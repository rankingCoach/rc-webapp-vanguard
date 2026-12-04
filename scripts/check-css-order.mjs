#!/usr/bin/env node
/**
 * CSS cascade-order gate (watchdog 2026-12-04). Rollup emits vanguard.css in module order, so reordering the entry's
 * exports reorders the cascade: 6d1ba080 re-sorted src/index.ts and `.rc-text{margin:0}` moved before the utility
 * margins, opening an 8px gap in rc-webapp's Meta tab. For every style rule present in BOTH the built CSS and the
 * baseline (selector + enclosing at-rules + occurrence number), the relative order must be identical. Rules only in one
 * side are reported as added/removed counts (MUI-out removed many; expected).
 *
 * Baseline: the published package pinned in agentic-plans/mui-upgrade-gates/baseline/exported-prop-types.json (same
 * tarball as the prop-type gate, verified by sha256).
 * Usage: node scripts/check-css-order.mjs [packageRoot]   (default: repo root; checks dist/ and dist-wordpress/)
 */
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const target = path.resolve(process.argv[2] ?? ROOT);
const { baseline } = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'agentic-plans/mui-upgrade-gates/baseline/exported-prop-types.json'), 'utf8'),
);
const cache = path.join(os.tmpdir(), 'vanguard-prop-type-baseline', baseline.sha256);
if (!fs.existsSync(path.join(cache, 'package/dist/vanguard.css'))) {
  fs.mkdirSync(cache, { recursive: true });
  const out = execFileSync(
    'npm',
    ['pack', `${baseline.package}@${baseline.version}`, '--registry=https://registry.npmjs.org', '--pack-destination', cache, '--silent'],
    { encoding: 'utf8' },
  ).trim();
  const tgz = path.join(cache, out.split('\n').pop());
  const digest = crypto.createHash('sha256').update(fs.readFileSync(tgz)).digest('hex');
  if (digest !== baseline.sha256) {
    console.error(`baseline sha256 mismatch: ${digest} (expected ${baseline.sha256})`);
    process.exit(2);
  }
  execFileSync('tar', ['-xzf', tgz, '-C', cache]);
}

/** Style-rule keys in document order: `<at-rule context> > <selector> #<occurrence>`. */
const ruleKeys = (css) => {
  const src = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const keys = [];
  const stack = [];
  const seen = new Map();
  let start = 0;
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (ch === '{') {
      const prelude = src.slice(start, i).trim().replace(/\s+/g, ' ');
      stack.push(prelude);
      if (!prelude.startsWith('@') && !stack.slice(0, -1).some((p) => /^@(keyframes|-webkit-keyframes|font-face)/.test(p))) {
        const key = `${stack.slice(0, -1).join(' > ')} > ${prelude}`;
        const n = (seen.get(key) ?? 0) + 1;
        seen.set(key, n);
        keys.push(`${key} #${n}`);
      }
      start = i + 1;
    } else if (ch === '}') {
      stack.pop();
      start = i + 1;
    } else if (ch === ';' && stack.length === 0) {
      start = i + 1; // top-level @charset / @import
    }
  }
  return keys;
};

const allow = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'agentic-plans/mui-upgrade-gates/baseline/css-order-allow.json'), 'utf8'),
).allowMoved;
let failed = false;
for (const bundle of ['dist', 'dist-wordpress']) {
  const headFile = path.join(target, bundle, 'vanguard.css');
  const baseFile = path.join(cache, 'package', bundle, 'vanguard.css');
  if (!fs.existsSync(headFile) || !fs.existsSync(baseFile)) {
    console.error(`missing ${bundle}/vanguard.css (${fs.existsSync(headFile) ? 'baseline' : 'head'})`);
    process.exit(2);
  }
  const base = ruleKeys(fs.readFileSync(baseFile, 'utf8'));
  const head = ruleKeys(fs.readFileSync(headFile, 'utf8'));
  const inHead = new Set(head);
  const inBase = new Set(base);
  const commonBase = base.filter((k) => inHead.has(k));
  const commonHead = head.filter((k) => inBase.has(k));
  // Rules that must move = common rules not on the longest common subsequence of the two orders.
  const n = commonBase.length;
  const m = commonHead.length;
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      dp[i][j] = commonBase[i] === commonHead[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const moved = [];
  for (let i = 0, j = 0; i < n && j < m; ) {
    if (commonBase[i] === commonHead[j]) {
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      moved.push(commonBase[i]);
      i += 1;
    } else j += 1;
  }
  const allowed = new Set(allow[bundle] ?? []);
  const unexpected = moved.filter((k) => !allowed.has(k));
  const stale = [...allowed].filter((k) => !moved.includes(k));
  const mismatches = unexpected.length + stale.length;
  const examples = [
    ...(process.env.CSS_ORDER_ALL ? moved : unexpected.slice(0, 8)).map((k) => `  moved: ${k}`),
    ...stale.map((k) => `  stale allow entry: ${k}`),
  ];
  const removed = base.length - commonBase.length;
  const added = head.length - commonHead.length;
  console.log(
    `${bundle}/vanguard.css vs ${baseline.package}@${baseline.version}: common rules ${commonBase.length}, ` +
      `rules out of order ${moved.length} (allowed ${moved.length - unexpected.length}, unexpected ${unexpected.length}, stale allow ${stale.length}); removed ${removed}, added ${added}`,
  );
  for (const e of examples) console.log(e);
  if (mismatches) failed = true;
}
process.exit(failed ? 1 : 0);
