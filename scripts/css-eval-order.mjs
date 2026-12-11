#!/usr/bin/env node
/**
 * Stylesheet evaluation order, a cheap PRE-BUILD signal for the CSS-order gate. The build gate is the authority:
 * scripts/check-css-order.mjs on the built dist/ and dist-wordpress/ (plus a byte diff of vanguard.css against the last
 * green pack) decides; this script only predicts, without a build, whether a source change moves stylesheets.
 *
 * Rollup emits vanguard.css in module order, which follows ES module evaluation order. This walks that order from an
 * entry (static imports and re-exports in statement order, depth first, each module once; type-only imports skipped;
 * resolution = TypeScript's, with tsconfig.app.json paths) and lists the stylesheet imports in the order they are
 * first reached. A new import edge in an existing component (865c51df: Modal.tsx importing ModalBody/Footer/Header)
 * reorders this list; the spec reproduces that as its positive control.
 *
 * Not modelled: Vite's own CSS concatenation details, dynamic import(). Package stylesheets are listed where first
 * imported; JS modules inside node_modules are not walked.
 *
 * Usage: node scripts/css-eval-order.mjs [entry …]                print the order (default: both entries)
 *        node scripts/css-eval-order.mjs --against <git-ref> [entry …]
 *            compare the working tree with <ref> (files changed under src/ since <ref> replaced by their <ref>
 *            version, files added since <ref> removed); exit 1 when an entry's order differs.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const ts = require(path.join(ROOT, 'node_modules/typescript5'));
const STYLE = /\.(s?css|sass|less)$/;
export const ENTRIES = ['src/index.ts', 'src/index-wordpress.ts'];

/**
 * Stylesheets reached from `entry`, in evaluation order (repo-relative paths).
 * `overlay`: { 'repo/relative/path': content | null } replaces a file's content, or removes the file (null).
 */
export const stylesheetOrder = (entry, overlay = {}, root = ROOT) => {
  const files = new Map(Object.entries(overlay).map(([k, v]) => [path.resolve(root, k), v]));
  const config = ts.parseJsonConfigFileContent(
    ts.readConfigFile(path.join(root, 'tsconfig.app.json'), ts.sys.readFile).config,
    ts.sys,
    root,
  );
  const host = ts.createCompilerHost(config.options);
  const exists = host.fileExists.bind(host);
  const readFile = host.readFile.bind(host);
  host.fileExists = (f) => (files.has(path.resolve(f)) ? files.get(path.resolve(f)) !== null : exists(f));
  host.readFile = (f) => (files.has(path.resolve(f)) ? (files.get(path.resolve(f)) ?? undefined) : readFile(f));
  const resolve = (spec, from) => ts.resolveModuleName(spec, from, config.options, host).resolvedModule;

  const seen = new Set();
  const order = [];
  const unresolved = [];
  const visit = (file) => {
    if (seen.has(file)) return;
    seen.add(file);
    if (STYLE.test(file)) {
      order.push(path.relative(root, file));
      return;
    }
    const text = host.readFile(file);
    if (text === undefined) throw new Error(`css-eval-order: cannot read ${path.relative(root, file)}`);
    const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
    for (const st of source.statements) {
      if (!((ts.isImportDeclaration(st) || ts.isExportDeclaration(st)) && st.moduleSpecifier)) continue;
      if (ts.isImportDeclaration(st) ? st.importClause?.isTypeOnly : st.isTypeOnly) continue;
      const spec = st.moduleSpecifier.text;
      if (STYLE.test(spec)) {
        if (spec.startsWith('.')) visit(path.resolve(path.dirname(file), spec));
        else {
          // Aliased stylesheet (e.g. '@globalStyles.module.scss'): resolve the alias through a .ts twin of the name.
          // A package stylesheet (e.g. 'cropperjs/src/css/cropper.scss'): Node resolution from the importing file.
          const twin = resolve(spec.replace(STYLE, ''), file);
          let pkg = null;
          try {
            pkg = createRequire(file).resolve(spec);
          } catch {}
          if (twin && !twin.isExternalLibraryImport)
            visit(path.resolve(twin.resolvedFileName.replace(/\.(tsx?|d\.ts)$/, spec.match(STYLE)[0])));
          else if (pkg) visit(pkg);
          else unresolved.push(`${spec} in ${path.relative(root, file)}`);
        }
        continue;
      }
      const r = resolve(spec, file);
      if (!r) {
        if (spec.startsWith('.') || spec.startsWith('@')) unresolved.push(`${spec} in ${path.relative(root, file)}`);
        continue;
      }
      if (r.isExternalLibraryImport || r.resolvedFileName.endsWith('.d.ts')) continue;
      visit(path.resolve(r.resolvedFileName));
    }
  };
  visit(path.resolve(root, entry));
  return { order, unresolved };
};

/** Overlay that turns the working tree back into `ref` for every file under src/ changed or added since `ref`. */
export const overlayOf = (ref, root = ROOT) => {
  const out = execFileSync('git', ['diff', '--name-status', '--no-renames', ref, '--', 'src'], { cwd: root, encoding: 'utf8' });
  const overlay = {};
  for (const line of out.split('\n').filter(Boolean)) {
    const [status, file] = line.split('\t');
    overlay[file] = status === 'A' ? null : execFileSync('git', ['show', `${ref}:${file}`], { cwd: root, encoding: 'utf8' });
  }
  return overlay;
};

/** Line diff of two orders: what moved, was added or removed. */
export const orderDiff = (before, after) => {
  const a = new Set(before);
  const b = new Set(after);
  const common = (list, other) => list.filter((x) => other.has(x));
  const [ca, cb] = [common(before, b), common(after, a)];
  return {
    removed: before.filter((x) => !b.has(x)),
    added: after.filter((x) => !a.has(x)),
    moved: cb.filter((x, i) => ca[i] !== x),
  };
};

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const at = args.indexOf('--against');
  const ref = at >= 0 ? args.splice(at, 2)[1] : null;
  const entries = args.length ? args : ENTRIES;
  let failed = 0;
  for (const entry of entries) {
    const now = stylesheetOrder(entry);
    for (const u of now.unresolved) console.error(`unresolved: ${u}`);
    if (!ref) {
      console.log(`# ${entry}\n${now.order.join('\n')}`);
      continue;
    }
    const then = stylesheetOrder(entry, overlayOf(ref));
    const diff = orderDiff(then.order, now.order);
    const same = !diff.removed.length && !diff.added.length && !diff.moved.length;
    console.log(`${entry} vs ${ref}: ${same ? 'IDENTICAL' : 'DIFFERS'} (${now.order.length} stylesheets now, ${then.order.length} then)`);
    for (const [k, v] of Object.entries(diff)) for (const x of v) console.log(`  ${k}: ${x}`);
    if (!same) failed = 1;
  }
  process.exit(failed);
}
