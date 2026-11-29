#!/usr/bin/env node
/**
 * MUI removal gate (owner decision 2026-11-29): no MUI or emotion code ships in the runtime files of dist/ and
 * dist-wordpress/. Scans every .js/.mjs/.cjs/.css file (the vendored .d.ts prop types under types/ are allowed and
 * reported separately) for bare module specifiers and code markers that only MUI/emotion bring.
 *
 * Usage: node scripts/check-no-mui-runtime.mjs [packageRoot]   (default: cwd; packageRoot holds dist/ and dist-wordpress/)
 * Exit 1 when any runtime file matches.
 */
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.argv[2] ?? process.cwd());
const MARKERS = [
  { name: '@mui/ specifier', re: /["'`]@mui\// },
  { name: '@emotion/ specifier', re: /["'`]@emotion\// },
  { name: 'MuiThemeProvider', re: /\bMuiThemeProvider\b/ },
  { name: 'createTheme', re: /\bcreateTheme\b/ },
  { name: 'emotion __emotion marker', re: /__emotion_|__EMOTION_/ },
  { name: 'emotion css-cache key', re: /data-emotion/ },
  { name: 'stylis', re: /\bstylis\b/ },
];
const runtime = /\.(m|c)?js$|\.css$/;
const walk = (dir) =>
  fs.existsSync(dir)
    ? fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
        const full = path.join(dir, e.name);
        return e.isDirectory() ? walk(full) : [full];
      })
    : [];
let hits = 0;
let typeHits = 0;
for (const bundle of ['dist', 'dist-wordpress']) {
  const files = walk(path.join(root, bundle));
  if (files.length === 0) {
    console.error(`missing ${bundle}/ under ${root}`);
    process.exit(2);
  }
  for (const file of files) {
    const rel = path.relative(root, file);
    if (file.endsWith('.d.ts')) {
      if (/["']@mui\/|["']@emotion\//.test(fs.readFileSync(file, 'utf8'))) typeHits += 1;
      continue;
    }
    if (!runtime.test(file)) continue;
    const text = fs.readFileSync(file, 'utf8');
    const found = MARKERS.filter((m) => m.re.test(text)).map((m) => m.name);
    if (found.length) {
      hits += 1;
      if (hits <= 40) console.log(`${rel}: ${found.join(', ')}`);
    }
  }
}
console.log(`runtime files with MUI/emotion markers: ${hits}`);
console.log(`vendored .d.ts files naming @mui/@emotion (allowed, types only): ${typeHits}`);
process.exit(hits === 0 ? 0 : 1);
