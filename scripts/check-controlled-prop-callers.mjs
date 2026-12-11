#!/usr/bin/env node
/**
 * Controlled-prop caller gate (5.0, R1-9 F1). A component whose old controlled props were removed (it has an entry in
 * the prop-type gate's `allow.removedProps`) must have no caller left in src/** that still passes an old name: React
 * ignores the unknown prop at runtime, so a caller merged after the rename silently stops working.
 *
 * Runs the controlled-props codemod in dry run (writes nothing) over every src file. In-repo callers import the
 * component through `@vanguard/<Dir>/...` or a relative path, so the codemod is handed, per file, exactly those import
 * specifiers for the public barrel and the folders of renamed components. Same-name callbacks are inspected for
 * legacy argument use, including local referenced functions when their declaration is available.
 *
 *   node scripts/check-controlled-prop-callers.mjs [srcRoot]      exit 1 and a list when an old-name site is left
 *
 * Not seen (the codemod's own limits): namespace/default imports and `Comp.Root`-style property-access tags.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createTransform } from '../codemods/controlled-props/index.mjs';
import { RULES_BY_COMPONENT } from '../codemods/controlled-props/rules.mjs';
import { parse, ts, walk } from '../codemods/lib/common.mjs';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ALLOW_FILE = path.join(repo, 'agentic-plans/mui-upgrade-gates/baseline/exported-prop-types.json');

/** Components the gate already records as renamed, limited to those the codemod has a rule for. */
export const renamedComponents = (allowFile = ALLOW_FILE) =>
  Object.keys(JSON.parse(fs.readFileSync(allowFile, 'utf8')).allow?.removedProps ?? {}).filter((c) =>
    RULES_BY_COMPONENT.has(c),
  );

const importSpecifiers = (file, text) =>
  parse(file, text)
    .statements.filter((s) => ts.isImportDeclaration(s) && ts.isStringLiteral(s.moduleSpecifier))
    .map((s) => s.moduleSpecifier.text);

/** The import specifiers in `file` that point into a renamed component's folder under `coreRoot`. */
const componentSpecifiers = (file, text, srcRoot, coreRoot, components) =>
  importSpecifiers(file, text).filter((spec) => {
    let target;
    if (spec.startsWith('.')) target = path.resolve(path.dirname(file), spec);
    else if (spec.startsWith('@vanguard/')) target = path.join(coreRoot, spec.slice('@vanguard/'.length));
    else return false;
    const withoutExtension = target.replace(/\.[cm]?[jt]sx?$/, '');
    if (withoutExtension === srcRoot || withoutExtension === path.join(srcRoot, 'index')) return true;
    return components.some((component) => {
      const dir = path.join(coreRoot, component);
      return withoutExtension === dir || target.startsWith(dir + path.sep);
    });
  });

/** A rewrite the codemod would make, or a site it leaves for a person, is an old name still in use. */
const isOldNameSite = (kind, [rule, , reason, detail]) => {
  if (kind === 'count') return !String(rule).startsWith('excluded:');
  if (kind === 'skip' && reason === 'spread-props') return String(detail).includes('visible');
  return true;
};

export const findOldNameSites = (srcRoot, components) => {
  const coreRoot = path.join(srcRoot, 'core');
  const sites = [];
  for (const file of walk(srcRoot, ['.ts', '.tsx'])) {
    const text = fs.readFileSync(file, 'utf8');
    const packageNames = componentSpecifiers(file, text, srcRoot, coreRoot, components);
    if (!packageNames.length) continue;
    const events = [];
    const report = {
      count: (...a) => events.push(['count', [a[0]]]),
      skip: (...a) => events.push(['skip', a]),
      flag: (...a) => events.push(['flag', a]),
    };
    const next = createTransform({ packageNames, only: components, checkSameName: true })(file, text, report);
    const old = events.filter(([kind, a]) => isOldNameSite(kind, a));
    if (next !== text || old.length)
      sites.push({
        file: path.relative(srcRoot, file),
        what: old.map(([kind, a]) => (kind === 'count' ? a[0] : `${a[2]}:${a[1]} ${a[3] ?? ''}`.trim())),
      });
  }
  return sites;
};

if (process.argv[1] && fs.realpathSync(fileURLToPath(import.meta.url)) === fs.realpathSync(path.resolve(process.argv[1]))) {
  const srcRoot = path.resolve(process.argv[2] ?? path.join(repo, 'src'));
  const components = renamedComponents();
  const sites = findOldNameSites(srcRoot, components);
  console.log(`controlled-prop callers: ${components.join(', ')} — ${sites.length} file(s) still pass an old name`);
  for (const s of sites) console.log(`  ${s.file}: ${s.what.join('; ')}`);
  process.exit(sites.length ? 1 : 0);
}
