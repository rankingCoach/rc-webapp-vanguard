import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const bundles = ['dist', 'dist-wordpress'];
const stamp = (bundle) => path.join(root, bundle, '.declaration-build-inputs');
const manifest = () => JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

function buildInputs() {
  const inputs = execFileSync('git', [
    'ls-files', '-z', '--cached', '--others', '--exclude-standard', '--',
    'src', 'config', 'vite.config.lib.ts', 'vite.config.wordpress.ts', 'tsconfig*.json', 'pnpm-lock.yaml',
    '.storybook/vite-plugin-tsgo-checker.ts', 'scripts/common-subpaths.mjs', 'scripts/build-subpaths.mjs',
    'scripts/vendor-mui-types.mjs', 'scripts/fix-dynamic-imports.js', 'scripts/cleanup-wordpress-assets.js',
    'scripts/vanguard-config.js',
  ], { cwd: root, encoding: 'utf8' }).split('\0');
  // Publish can assign a prerelease version after the build. The rest of the manifest affects the package contract.
  const { version, ...packageInputs } = manifest();
  const hash = createHash('sha256').update(JSON.stringify(packageInputs));
  // The build reads the local, git-ignored .vanguardrc (scripts/vanguard-config.js; e.g. buildOptions.minify in
  // vite.config.lib.ts), so git ls-files never lists it: hash its content, or its absence, directly.
  const vanguardrc = path.join(root, '.vanguardrc');
  hash.update(JSON.stringify(['.vanguardrc', fs.existsSync(vanguardrc) ? fs.readFileSync(vanguardrc, 'utf8') : null]));
  for (const file of [...new Set(inputs)].sort()) {
    if (!file || /\.(?:spec|test|stories|story)\.[^/]+$/.test(file)) continue;
    const source = path.join(root, file);
    if (!fs.statSync(source, { throwIfNoEntry: false })?.isFile()) continue;
    hash.update(JSON.stringify([file, createHash('sha256').update(fs.readFileSync(source)).digest('hex')]));
  }
  return hash.digest('hex');
}

export function packedDistProblem() {
  for (const bundle of bundles) {
    const entry = `${bundle}/types/index.d.ts`;
    if (!fs.existsSync(path.join(root, entry))) return `Missing ${entry}. Build both bundles first.`;
    if (!fs.existsSync(stamp(bundle))) return `Missing build proof for ${bundle}. Rebuild both bundles first.`;
  }
  const inputs = buildInputs();
  for (const bundle of bundles) {
    if (fs.readFileSync(stamp(bundle), 'utf8') !== inputs) {
      return `Stale declaration build: ${bundle} was built from different inputs. Rebuild both bundles first.`;
    }
  }
}

export function installPackedDeclarationConsumers(scratch, tarball) {
  const problem = packedDistProblem();
  if (problem) throw new Error(problem);
  if (tarball) {
    execFileSync('python3', [
      path.join(root, 'agentic-plans/mui-upgrade-gates/package-dist-identity.py'), path.resolve(tarball), root,
    ], { stdio: 'inherit' });
  } else {
    const packed = execFileSync('pnpm', ['--config.ignore-scripts=true', 'pack', '--json', '--pack-destination', scratch], {
      cwd: root,
      encoding: 'utf8',
      maxBuffer: 8 * 1024 * 1024,
    });
    tarball = path.join(scratch, path.basename(JSON.parse(packed).filename));
  }

  const { devDependencies, peerDependencies } = manifest();
  const peers = Object.entries(peerDependencies).map(([name, range]) => `${name}@${range}`);
  const reactTypes = ['@types/react', '@types/react-dom'].map((name) => `${name}@${devDependencies[name]}`);
  const consumers = {};
  for (const mode of ['default', 'wordpress']) {
    const consumer = path.join(scratch, mode);
    fs.mkdirSync(consumer);
    fs.writeFileSync(path.join(consumer, 'package.json'), '{"private":true}\n');
    if (mode === 'wordpress') fs.writeFileSync(path.join(consumer, '.vanguardrc'), '{"mode":"wordpress"}\n');
    execFileSync('npm', ['install', '--no-audit', '--no-fund', tarball, ...peers, ...reactTypes], {
      cwd: consumer,
      stdio: 'inherit',
    });
    consumers[mode] = consumer;
  }
  return consumers;
}

if (process.argv[1] && fs.existsSync(process.argv[1]) && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [argument, bundle] = process.argv.slice(2);
  if (argument === '--record-build') {
    if (!bundles.includes(bundle)) throw new Error(`Unknown declaration bundle: ${bundle}`);
    fs.accessSync(path.join(root, bundle, 'types/index.d.ts'));
    fs.writeFileSync(stamp(bundle), buildInputs());
  } else {
    const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'vanguard-packed-declarations-'));
    try {
      const consumers = installPackedDeclarationConsumers(scratch, argument && path.resolve(argument));
      const environment = {
        ...process.env,
        VG_PACKED_DECLARATIONS_REQUIRED: '1',
        VG_PACKED_DEFAULT_CONSUMER: consumers.default,
        VG_PACKED_WORDPRESS_CONSUMER: consumers.wordpress,
      };
      execFileSync(process.execPath, [
        path.join(root, 'node_modules/vitest/vitest.mjs'), 'run', 'scripts/_packed-declarations.spec.ts',
        'scripts/_dist-root-node.spec.ts',
        '--project', 'scripts', '--maxWorkers=1',
      ], { cwd: root, env: environment, stdio: 'inherit' });
    } finally {
      fs.rmSync(scratch, { recursive: true, force: true });
    }
  }
}
