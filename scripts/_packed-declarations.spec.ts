import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript5';
import { describe, expect, test } from 'vitest';
import baseline from './packed-declarations.baseline.json';

// Install the same tarball into two clean consumer projects with React & React DOM types.
// Before installing the WordPress copy, write {"mode":"wordpress"} to its .vanguardrc.
// Pass both project directories via VG_PACKED_DEFAULT_CONSUMER and VG_PACKED_WORDPRESS_CONSUMER.
const consumers = {
  default: process.env.VG_PACKED_DEFAULT_CONSUMER,
  wordpress: process.env.VG_PACKED_WORDPRESS_CONSUMER,
};

describe.skipIf(!consumers.default && !consumers.wordpress)('strict packed declarations', () => {
  test.each(['default', 'wordpress'] as const)('checks the %s published entry graph', (variant) => {
    const consumer = consumers[variant];
    if (!consumer) throw new Error('Provide both clean consumer project directories');
    const root = path.resolve(consumer);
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
