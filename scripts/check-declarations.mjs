#!/usr/bin/env node
/**
 * Declaration completeness gate (watchdog 2026-12-06, after B's TS4023 on Modal.tsx): vite-plugin-dts logs a TypeScript
 * error, DROPS that module's .d.ts and the build still exits 0. This gate fails when:
 *  1. a build log contains a TypeScript error (`error TS<code>`);
 *  2. a source module of the default declaration build has no .d.ts in dist/types: the roots of tsconfig.dts.json
 *     (its include minus exclude, which equals vite.config.lib.ts's dts exclude plus src/index-wordpress.ts);
 *  3. a module reachable from the WordPress entry has no .d.ts in dist-wordpress/types (the same resolution as
 *     vite.config.wordpress.ts collectDeclarationSources; index-wordpress.d.ts ships as index.d.ts);
 *  4. a shipped .d.ts imports a relative path that does not resolve to a shipped file (comments ignored).
 *
 * Usage: node scripts/check-declarations.mjs <packageDir> [--root <sourceRoot>] [--log <file>]...
 *   packageDir: a built repo root or an unpacked tarball (`package/`). Exit 1 on a finding, 2 on setup errors.
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
// TS 7 (tsgo) has no JS compiler API; the declaration build uses the TS 5 copy too (see vite.config.lib.ts).
const ts = require('typescript5');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const parseConfig = (root) => {
  const parsed = ts.getParsedCommandLineOfConfigFile(path.join(root, 'tsconfig.dts.json'), {}, {
    ...ts.sys,
    onUnRecoverableConfigFileDiagnostic: (d) => {
      throw new Error(ts.flattenDiagnosticMessageText(d.messageText, '\n'));
    },
  });
  if (!parsed) throw new Error(`cannot parse ${root}/tsconfig.dts.json`);
  return parsed;
};

const toDts = (rel) => rel.replace(/\.(tsx|ts)$/, '.d.ts');
const isSource = (file) => /\.(tsx|ts)$/.test(file) && !file.endsWith('.d.ts');

/** Default entry: tsconfig.dts.json roots under src, minus the WordPress entry (it has its own build). */
export const expectedDefault = (root) => {
  const src = path.join(root, 'src') + path.sep;
  return parseConfig(root)
    .fileNames.map((f) => path.resolve(f))
    .filter((f) => f.startsWith(src) && isSource(f))
    .map((f) => path.relative(src, f))
    .filter((rel) => rel !== 'index-wordpress.ts')
    .map(toDts)
    .sort();
};

/** WordPress entry: every src module the entry reaches (vite.config.wordpress.ts collectDeclarationSources). */
export const expectedWordpress = (root) => {
  const parsed = parseConfig(root);
  const entry = path.join(root, 'src', 'index-wordpress.ts');
  if (!fs.existsSync(entry)) return [];
  const src = path.join(root, 'src') + path.sep;
  const program = ts.createProgram([entry], { ...parsed.options, noEmit: true });
  return program
    .getSourceFiles()
    .map((f) => path.resolve(f.fileName))
    .filter((f) => f.startsWith(src) && isSource(f))
    .map((f) => path.relative(src, f))
    .map((rel) => (rel === 'index-wordpress.ts' ? 'index.d.ts' : toDts(rel)))
    .sort();
};

const walk = (dir) =>
  fs.existsSync(dir)
    ? fs.readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.d.ts'))
    : [];

/** Relative imports of shipped .d.ts files that resolve to nothing shipped (ts.preProcessFile skips comments). */
export const danglingImports = (typesDir) => {
  const out = [];
  for (const rel of walk(typesDir)) {
    const file = path.join(typesDir, rel);
    const { importedFiles } = ts.preProcessFile(fs.readFileSync(file, 'utf8'), true, true);
    for (const { fileName: spec } of importedFiles) {
      if (!spec.startsWith('.')) continue;
      const base = path.resolve(path.dirname(file), spec);
      const stem = base.replace(/\.(tsx|ts|js|mjs)$/, '');
      const candidates = [`${stem}.d.ts`, base, `${base}.d.ts`, path.join(base, 'index.d.ts')];
      if (!candidates.some((c) => fs.existsSync(c) && fs.statSync(c).isFile())) out.push(`${rel} -> ${spec}`);
    }
  }
  return out.sort();
};

export const tsErrors = (logText) => logText.split('\n').filter((line) => /\berror TS\d+/.test(line));

export const check = ({ pkg, root = ROOT, logs = [] }) => {
  const findings = [];
  for (const log of logs) {
    for (const line of tsErrors(fs.readFileSync(log, 'utf8'))) findings.push(`TypeScript error in ${log}: ${line.trim()}`);
  }
  const has = (dir, rel) => fs.existsSync(path.join(pkg, dir, rel));
  const lib = expectedDefault(root);
  for (const rel of lib) if (!has('dist/types', rel)) findings.push(`missing declaration dist/types/${rel}`);
  const wp = fs.existsSync(path.join(pkg, 'dist-wordpress')) ? expectedWordpress(root) : [];
  for (const rel of wp) if (!has('dist-wordpress/types', rel)) findings.push(`missing declaration dist-wordpress/types/${rel}`);
  for (const dir of ['dist/types', 'dist-wordpress/types']) {
    for (const d of danglingImports(path.join(pkg, dir))) findings.push(`dangling import in ${dir}/${d}`);
  }
  return { findings, counts: { default: lib.length, wordpress: wp.length } };
};

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const pkg = args[0];
  if (!pkg || !fs.existsSync(pkg)) {
    console.error('usage: check-declarations.mjs <packageDir> [--root <sourceRoot>] [--log <file>]...');
    process.exit(2);
  }
  const logs = [];
  let root = ROOT;
  for (let i = 1; i < args.length; i += 2) {
    if (args[i] === '--log') logs.push(args[i + 1]);
    else if (args[i] === '--root') root = path.resolve(args[i + 1]);
    else {
      console.error(`unknown option ${args[i]}`);
      process.exit(2);
    }
  }
  let result;
  try {
    result = check({ pkg: path.resolve(pkg), root, logs });
  } catch (error) {
    console.error(String(error?.message ?? error));
    process.exit(2);
  }
  const { findings, counts } = result;
  console.log(
    `declarations: default ${counts.default} expected, wordpress ${counts.wordpress} expected, logs ${logs.length}; findings: ${findings.length}`,
  );
  for (const f of findings) console.log(`  ${f}`);
  process.exit(findings.length ? 1 : 0);
}
