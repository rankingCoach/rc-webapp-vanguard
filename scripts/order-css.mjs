/**
 * The shipped stylesheet = the root entry's stylesheet, byte for byte, then the CSS only the `./common/<Name>` entries
 * add (watchdog, D7: classic output identity). Inputs: dist-root-css/vanguard.css (root entry alone, same config) and
 * dist/vanguard.css (all entries). The MUI compat block (D15) stays last: common CSS goes between it and the root part.
 * Every top-level node of the full sheet not consumed by the root sheet is appended in
 * its full-build order; the full sheet must contain every root node. Removes dist-root-css afterwards.
 *
 * Usage: node scripts/order-css.mjs [root]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import postcss from 'postcss';

// D15 (config/mui-compat-last.ts): the MUI compat block behind this marker stays the last block of the sheet.
const MUI_COMPAT_MARKER = '/*! vanguard:mui-compat (D15) must stay last */';
const splitCompat = (css) => {
  const at = css.indexOf(MUI_COMPAT_MARKER);
  return at < 0 ? [css, ''] : [css.slice(0, at), css.slice(at)];
};

export const orderCss = (rootSheet, fullSheet) => {
  const [rootCss, compat] = splitCompat(rootSheet);
  const [fullCss, fullCompat] = splitCompat(fullSheet);
  if (fullCompat !== compat) throw new Error('the MUI compat block differs between the root pass and the full build');
  const remaining = new Map();
  for (const node of postcss.parse(rootCss).nodes) {
    const key = node.toString();
    remaining.set(key, (remaining.get(key) ?? 0) + 1);
  }
  const added = [];
  for (const node of postcss.parse(fullCss).nodes) {
    const key = node.toString();
    const left = remaining.get(key) ?? 0;
    if (left > 0) remaining.set(key, left - 1);
    else added.push(node.type === 'decl' || (node.type === 'atrule' && !node.nodes) ? `${key};` : key);
  }
  const missing = [...remaining].filter(([, left]) => left > 0);
  if (missing.length) throw new Error(`${missing.length} root CSS node(s) missing from the full build, first: ${missing[0][0].slice(0, 120)}`);
  return { css: rootCss + added.join('') + compat, added: added.length };
};

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const root = path.resolve(process.argv[2] ?? path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
  const rootFile = path.join(root, 'dist-root-css/vanguard.css');
  const fullFile = path.join(root, 'dist/vanguard.css');
  const rootCss = fs.readFileSync(rootFile, 'utf8');
  const { css, added } = orderCss(rootCss, fs.readFileSync(fullFile, 'utf8'));
  fs.writeFileSync(fullFile, css);
  fs.rmSync(path.join(root, 'dist-root-css'), { recursive: true, force: true });
  console.log(`vanguard.css: root part ${Buffer.byteLength(rootCss)} bytes unchanged, ${added} common node(s) appended`);
}
