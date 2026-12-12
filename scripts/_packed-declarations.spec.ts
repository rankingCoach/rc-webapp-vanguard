import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript5';
import { describe, expect, test } from 'vitest';
import baseline from './packed-declarations.baseline.json';

const repo = path.resolve(__dirname, '..');
const baselinePath = 'scripts/packed-declarations.baseline.json';
const baselineOrigin = 'ab4f632f';
const variants = ['default', 'wordpress'] as const;
const git = (...arguments_: string[]) => execFileSync('git', arguments_, { cwd: repo, encoding: 'utf8' }).trim();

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
});

// The release runner installs the same tarball into clean default and WordPress consumers.
const required = process.env.VG_PACKED_DECLARATIONS_REQUIRED === '1';
const consumers = {
  default: process.env.VG_PACKED_DEFAULT_CONSUMER,
  wordpress: process.env.VG_PACKED_WORDPRESS_CONSUMER,
};

describe.skipIf(!required && !consumers.default && !consumers.wordpress)('strict packed declarations', () => {
  test.each(variants)('checks the %s published entry graph', (variant) => {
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
    // Exact equality rejects new diagnostics, including duplicates, and requires removing resolved baseline entries.
    expect(diagnostics.sort()).toEqual(baseline[variant]);
  }, 30_000);
});
