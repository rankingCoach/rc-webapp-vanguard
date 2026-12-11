import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import type * as TS from 'typescript5';
import { type ResolvedConfig, preprocessCSS, resolveConfig } from 'vite';
import { MUI_COMPAT_ENTRY } from '../config/mui-compat-last';
import { repoRoot } from '../src/vanguard-config/_spec-scss';
import { commonEntries, scssSubpaths } from './common-subpaths.mjs';

const ts: typeof TS = createRequire(import.meta.url)('typescript5');
const sourceRoot = path.join(repoRoot, 'src') + path.sep;
const isStyle = (file: string) => /\.(?:scss|css)$/.test(file);
const tokens = 'src/vanguard-config/vanguard-tokens.generated.css';
const wordpressTokens = 'src/vanguard-config/vanguard-tokens.wordpress.generated.css';

const moduleReferences = (file: string): string[] => {
  const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest);
  const imports: string[] = [];
  const visit = (node: TS.Node) => {
    if (
      (ts.isImportDeclaration(node) && !node.importClause?.isTypeOnly) ||
      (ts.isExportDeclaration(node) && !node.isTypeOnly)
    ) {
      if (node.moduleSpecifier && ts.isStringLiteralLike(node.moduleSpecifier)) imports.push(node.moduleSpecifier.text);
    } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      const [argument] = node.arguments;
      if (argument && ts.isStringLiteralLike(argument)) imports.push(argument.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return imports;
};

const bundleStyles = async (entries: string[], config: ResolvedConfig): Promise<string[]> => {
  const visited = new Set<string>();
  const styles: string[] = [];
  const resolveModule = config.createResolver({ asSrc: true });
  const pending = entries.map((entry) => path.join(repoRoot, entry));
  const options = { moduleResolution: ts.ModuleResolutionKind.Bundler };
  const host = ts.createModuleResolutionCache(repoRoot, (name) => name, options);

  const visit = async (file: string): Promise<void> => {
    if (!file.startsWith(sourceRoot) || visited.has(file)) return;
    visited.add(file);
    if (isStyle(file)) {
      styles.push(path.relative(repoRoot, file));
      return;
    }
    if (!/\.[cm]?[jt]sx?$/.test(file) || !fs.existsSync(file)) return;
    for (const reference of moduleReferences(file)) {
      if (
        !reference.startsWith('.') &&
        !config.resolve.alias.some(
          ({ find }) => typeof find === 'string' && (reference === find || reference.startsWith(`${find}/`)),
        )
      )
        continue;
      const resolved = await resolveModule(reference, file);
      const module =
        resolved ?? ts.resolveModuleName(reference, file, options, ts.sys, host).resolvedModule?.resolvedFileName;
      if (module) await visit(module.split('?')[0]);
    }
  };

  for (const file of pending) await visit(file);
  return styles;
};

export const compileBundleStyles = async () => {
  const config = await resolveConfig(
    { root: repoRoot, configFile: path.join(repoRoot, 'vite.config.lib.ts'), logLevel: 'silent' },
    'build',
  );
  const [library, wordpress] = await Promise.all([
    bundleStyles(['src/index.ts', ...Object.values<string>(commonEntries(repoRoot))], config),
    bundleStyles(['src/index-wordpress.ts'], config),
  ]);
  library.push(...scssSubpaths(repoRoot).map(({ file }: { file: string }) => file));
  const compat = path.relative(repoRoot, MUI_COMPAT_ENTRY);
  const bundleFiles = {
    library: [...new Set([...library, compat])],
    wordpress: [...wordpress.map((file) => (file === tokens ? wordpressTokens : file)), compat],
  };

  // Same Sass aliases and CSS Modules names as the library and WordPress builds, without writing a bundle.
  const sheets = new Map<string, { file: string; css: string; localNames: Map<string, string> }>();
  for (const file of new Set([...bundleFiles.library, ...bundleFiles.wordpress])) {
    const absolute = path.join(repoRoot, file);
    const { code, modules } = await preprocessCSS(fs.readFileSync(absolute, 'utf8'), absolute, config);
    const localNames = new Map<string, string>();
    for (const [local, exported] of Object.entries(modules ?? {})) {
      const [scoped] = exported.split(' ');
      if (scoped.startsWith(`${local}_`)) localNames.set(scoped, local);
    }
    sheets.set(file, { file, css: code, localNames });
  }
  return {
    library: bundleFiles.library.map((file) => sheets.get(file)!),
    wordpress: bundleFiles.wordpress.map((file) => sheets.get(file)!),
  };
};
