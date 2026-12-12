import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'vanguard-packed-declarations-'));

try {
  let tarball;
  if (process.argv[2]) {
    tarball = path.resolve(process.argv[2]);
  } else {
    for (const entry of ['dist/types/index.d.ts', 'dist-wordpress/types/index.d.ts']) {
      if (!fs.existsSync(path.join(root, entry))) {
        throw new Error(`Missing ${entry}. Build the library and WordPress bundle first.`);
      }
    }
    const packed = execFileSync('pnpm', ['--config.ignore-scripts=true', 'pack', '--json', '--pack-destination', scratch], {
      cwd: root,
      encoding: 'utf8',
      maxBuffer: 8 * 1024 * 1024,
    });
    tarball = path.join(scratch, path.basename(JSON.parse(packed).filename));
  }

  const environment = { ...process.env, VG_PACKED_DECLARATIONS_REQUIRED: '1' };
  const reactTypes = ['@types/react', '@types/react-dom'].map((name) => `${name}@${manifest.devDependencies[name]}`);
  for (const [mode, variable] of [
    ['default', 'VG_PACKED_DEFAULT_CONSUMER'],
    ['wordpress', 'VG_PACKED_WORDPRESS_CONSUMER'],
  ]) {
    const consumer = path.join(scratch, mode);
    fs.mkdirSync(consumer);
    fs.writeFileSync(path.join(consumer, 'package.json'), '{"private":true}\n');
    if (mode === 'wordpress') fs.writeFileSync(path.join(consumer, '.vanguardrc'), '{"mode":"wordpress"}\n');
    execFileSync('npm', ['install', '--no-audit', '--no-fund', tarball, ...reactTypes], {
      cwd: consumer,
      stdio: 'inherit',
    });
    environment[variable] = consumer;
  }

  execFileSync(process.execPath, [
    path.join(root, 'node_modules/vitest/vitest.mjs'), 'run', 'scripts/_packed-declarations.spec.ts',
    '--project', 'scripts', '--maxWorkers=1',
  ], { cwd: root, env: environment, stdio: 'inherit' });
} finally {
  fs.rmSync(scratch, { recursive: true, force: true });
}
