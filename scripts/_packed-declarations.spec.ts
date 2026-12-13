import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import ts from 'typescript5';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { installPackedDeclarationConsumers, packedDistProblem } from '../.github/scripts/verify-packed-declarations.mjs';
import baseline from './packed-declarations.baseline.json';

const repo = path.resolve(__dirname, '..');
const baselinePath = 'scripts/packed-declarations.baseline.json';
const baselineOrigin = 'ab4f632f';
const variants = ['default', 'wordpress'] as const;
const git = (...arguments_: string[]) => execFileSync('git', arguments_, { cwd: repo, encoding: 'utf8' }).trim();

test('release preflight rejects missing builds and input changes before attempting to pack', () => {
  const project = fs.mkdtempSync(path.join(os.tmpdir(), 'vg-dist-freshness-'));
  try {
    execFileSync('git', ['init', '--quiet', project]);
    const write = (file: string, contents: string) => {
      const target = path.join(project, file);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, contents);
    };
    const runner = '.github/scripts/verify-packed-declarations.mjs';
    write(runner, fs.readFileSync(path.join(repo, runner), 'utf8'));
    write('package.json', '{"version":"1.0.0"}');
    write('bin/pnpm', '#!/bin/sh\necho reached-packing >&2\nexit 1\n');
    fs.chmodSync(path.join(project, 'bin/pnpm'), 0o755);
    const run = (...args: string[]) => spawnSync(process.execPath, [path.join(project, runner), ...args], {
      env: { ...process.env, PATH: path.join(project, 'bin') + path.delimiter + process.env.PATH },
      encoding: 'utf8',
    });
    const check = () => {
      const result = run();
      expect(result.status).toBe(1);
      return result.stderr;
    };
    const record = (bundle: string) => {
      const result = run('--record-build', bundle);
      expect(result.status, result.stderr).toBe(0);
    };

    const source = 'src/index.ts';
    write(source, 'export type Value = string;');
    write('dist/types/index.d.ts', '');
    record('dist');
    expect(check()).toContain('Missing dist-wordpress/types/index.d.ts');
    write('dist-wordpress/types/index.d.ts', '');
    expect(check()).toContain('Missing build proof for dist-wordpress');
    record('dist-wordpress');
    expect(check()).toContain('reached-packing');

    write(source, 'export type Value = number;');
    expect(check()).toContain('Stale declaration build: dist ');
    record('dist');
    expect(check()).toContain('Stale declaration build: dist-wordpress ');
    record('dist-wordpress');
    write('package.json', '{"version":"1.1.0-rc.1"}');
    expect(check()).toContain('reached-packing');

    fs.unlinkSync(path.join(project, source));
    expect(check()).toContain('Stale declaration build: dist ');

    // r1-review-24 F8: the build reads the (git-ignored) local .vanguardrc through scripts/vanguard-config.js, e.g.
    // `buildOptions.minify` in vite.config.lib.ts; changing either changes the built bundles
    const rebuildBoth = () => {
      record('dist');
      record('dist-wordpress');
      expect(check()).toContain('reached-packing');
    };
    write('.gitignore', '.vanguardrc\n');
    rebuildBoth();
    write('.vanguardrc', '{"buildOptions":{"minify":false}}');
    expect(check()).toContain('Stale declaration build: dist ');
    rebuildBoth();
    fs.unlinkSync(path.join(project, '.vanguardrc'));
    expect(check()).toContain('Stale declaration build: dist ');
    rebuildBoth();
    write('scripts/vanguard-config.js', 'module.exports = class VanguardConfig {};');
    expect(check()).toContain('Stale declaration build: dist ');
  } finally {
    fs.rmSync(project, { recursive: true, force: true });
  }
});

test('the packed diagnostic baseline only shrinks', () => {
  const history = git('log', '--first-parent', '--reverse', '--format=%H', `${baselineOrigin}..HEAD`, '--', baselinePath);
  const commits = [baselineOrigin, ...history.split('\n').filter(Boolean)];
  const versions: [string, typeof baseline][] = commits.map((commit) => [
    commit,
    JSON.parse(git('show', `${commit}:${baselinePath}`)),
  ]);
  versions.push(['working tree', baseline]);

  for (let index = 1; index < versions.length; index += 1) {
    const [label, current] = versions[index];
    const [, previous] = versions[index - 1];
    for (const variant of variants) {
      const available = [...previous[variant]];
      const added: string[] = [];
      for (const diagnostic of current[variant]) {
        const found = available.indexOf(diagnostic);
        if (found === -1) added.push(diagnostic);
        else available.splice(found, 1);
      }
      expect(added, `Packed diagnostics added to ${variant} baseline at ${label}`).toEqual([]);
    }
  }
});

test('the publish job verifies strict packed declarations before publishing', () => {
  const workflow = fs.readFileSync(path.join(repo, '.github/workflows/publish.yml'), 'utf8');
  const check = workflow.indexOf('run: pnpm run verify:packed-declarations');
  expect(check).toBeGreaterThan(-1);
  expect(workflow.indexOf('run: npm publish')).toBeGreaterThan(check);
  const verifier = fs.readFileSync(path.join(repo, '.github/scripts/verify-packed-declarations.mjs'), 'utf8');
  expect(verifier).toContain("'scripts/_dist-root-node.spec.ts'");
});

// The release runner installs the same tarball into clean default and WordPress consumers.
const required = process.env.VG_PACKED_DECLARATIONS_REQUIRED === '1';
const consumers = {
  default: process.env.VG_PACKED_DEFAULT_CONSUMER,
  wordpress: process.env.VG_PACKED_WORDPRESS_CONSUMER,
};

const hasConsumers = Boolean(consumers.default || consumers.wordpress);

describe.skipIf(!required && !hasConsumers && Boolean(packedDistProblem()))('strict packed declarations', () => {
  let scratch: string | undefined;
  beforeAll(() => {
    if (hasConsumers) return;
    scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'vg-packed-vitest-'));
    Object.assign(consumers, installPackedDeclarationConsumers(scratch));
  }, 120_000);
  afterAll(() => {
    if (scratch) fs.rmSync(scratch, { recursive: true, force: true });
  });

  test.each(variants)('checks the %s published entry graph', async (variant) => {
    const consumer = consumers[variant];
    if (!consumer) throw new Error('Provide both clean consumer project directories');
    const root = fs.realpathSync(consumer);
    const packageRoot = path.join(root, 'node_modules/@rankingcoach/vanguard');
    const manifest = JSON.parse(fs.readFileSync(path.join(packageRoot, 'package.json'), 'utf8'));
    expect(fs.existsSync(path.join(packageRoot, 'dist/subpaths'))).toBe(variant === 'default');

    const entrypoints = [manifest.name as string];
    if (variant === 'default') {
      // CSS and compatibility asset exports do not promise TypeScript declarations.
      for (const [key, target] of Object.entries(manifest.exports as Record<string, string | { types?: string }>)) {
        if (key !== '.' && typeof target === 'object' && target.types) {
          entrypoints.push(manifest.name + key.slice(1));
        }
      }
      expect(entrypoints.length).toBeGreaterThan(1);
    }

    const file = path.join(root, 'vanguard-packed-declarations.ts');
    const imports = entrypoints.map(
      (specifier, index) => `import type * as Entry${index} from ${JSON.stringify(specifier)};`,
    );
    const options: ts.CompilerOptions = {
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      target: ts.ScriptTarget.ES2022,
      strict: true,
      skipLibCheck: false,
      noEmit: true,
    };
    const host = ts.createCompilerHost(options);
    host.getCurrentDirectory = () => root;
    const getSourceFile = host.getSourceFile;
    host.getSourceFile = (name, ...args) =>
      name === file ? ts.createSourceFile(file, imports.join('\n'), args[0]) : getSourceFile(name, ...args);
    const program = ts.createProgram([file], options, host);

    const diagnostics = ts.getPreEmitDiagnostics(program).map(({ file, code, messageText }) => {
      const location = file?.fileName.startsWith(packageRoot + path.sep)
        ? path.relative(packageRoot, file.fileName)
        : file && path.relative(root, file.fileName);
      return `${location ?? '<compiler>'}: TS${code}: ${ts.flattenDiagnosticMessageText(messageText, '\n')}`;
    });
    const entryImport = program.getSourceFile(file)?.statements[0];
    if (!entryImport || !ts.isImportDeclaration(entryImport)) throw new Error('Missing packed root import');
    const checker = program.getTypeChecker();
    const entrySymbol = checker.getSymbolAtLocation(entryImport.moduleSpecifier);
    if (!entrySymbol) throw new Error('Unresolved packed root import');
    const styleExport = checker.getExportsOfModule(entrySymbol).find(({ name }) => name === 'VanguardStyle');
    if (variant === 'wordpress') {
      if (!styleExport) throw new Error('The packed WordPress entry must export VanguardStyle');
      const style = checker.getAliasedSymbol(styleExport);
      const styleType = checker.getTypeOfSymbol(style);
      const { VanguardStyle } = await import('../src/wordpress/VanguardStyle');
      expect(styleType.getProperties().map(({ name }) => name).sort()).toEqual(Object.keys(VanguardStyle).sort());
      expect(checker.getIndexInfosOfType(styleType)).toEqual([]);
      expect(style.getJsDocTags().some(({ name }) => name === 'deprecated')).toBe(true);
    } else {
      expect(styleExport).toBeUndefined();
    }

    // Exact equality rejects new diagnostics, including duplicates, and requires removing resolved baseline entries.
    expect(diagnostics.sort()).toEqual(baseline[variant]);
  }, 30_000);
});
