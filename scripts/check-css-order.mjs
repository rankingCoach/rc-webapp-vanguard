#!/usr/bin/env node
/**
 * CSS cascade-order gate (watchdog 2026-12-04). Rollup emits vanguard.css in module order, so reordering the entry's
 * exports reorders the cascade: 6d1ba080 re-sorted src/index.ts and `.rc-text{margin:0}` moved before the utility
 * margins, opening an 8px gap in rc-webapp's Meta tab. For every style rule present in BOTH the built CSS and the
 * baseline (selector + enclosing at-rules + occurrence number), the relative order must match, apart from the recorded
 * exceptions. New exceptions must also pin each move's crossed rules in package order. Rules only in one side are
 * reported as added/removed counts (MUI-out removed many; expected).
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

const { allowMoved, expectedMoves, renamedCrossings } = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'agentic-plans/mui-upgrade-gates/baseline/css-order-allow.json'), 'utf8'),
);
let failed = false;
for (const bundle of ['dist', 'dist-wordpress']) {
  const headFile = path.join(target, bundle, 'vanguard.css');
  const baseFile = path.join(cache, 'package', bundle, 'vanguard.css');
  if (!fs.existsSync(headFile) || !fs.existsSync(baseFile)) {
    console.error(`missing ${bundle}/vanguard.css (${fs.existsSync(headFile) ? 'baseline' : 'head'})`);
    process.exit(2);
  }
  const base = ruleKeys(fs.readFileSync(baseFile, 'utf8'));
  const renames = new Map((renamedCrossings[bundle] ?? []).map(({ oldKey, newKey }) => [newKey, oldKey]));
  const head = ruleKeys(fs.readFileSync(headFile, 'utf8')).map((k) => renames.get(k) ?? k);
  const inHead = new Set(head);
  if (inHead.size !== head.length) {
    const seen = new Set();
    for (const k of head) {
      if (seen.has(k)) console.error(`${bundle}/vanguard.css: duplicate crossing identity: ${k}`);
      seen.add(k);
    }
    failed = true;
    continue;
  }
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
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (commonBase[i] === commonHead[j]) {
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      moved.push(commonBase[i]);
      i += 1;
    } else j += 1;
  }
  moved.push(...commonBase.slice(i));
  const movedKeys = new Set(moved);
  const allowed = new Set(allowMoved[bundle] ?? []);
  const expected = expectedMoves[bundle] ?? [];
  const expectedKeys = new Set(expected.map(({ key }) => key));
  const unexpected = moved.filter((k) => !allowed.has(k) && !expectedKeys.has(k));
  const stale = [...allowed].filter((k) => !movedKeys.has(k));
  const missing = expected.filter(({ key }) => !movedKeys.has(key));
  const basePositions = new Map(commonBase.map((k, i) => [k, i]));
  const headPositions = new Map(commonHead.map((k, i) => [k, i]));
  const changedRanges = [];
  for (const { key, crossedCount, crossedSha256 } of expected) {
    if (!movedKeys.has(key)) continue;
    const from = basePositions.get(key);
    const to = headPositions.get(key);
    // Include each crossed key's final side to distinguish opposite moves across the same range.
    const crossed = commonHead.flatMap((k, i) =>
      (basePositions.get(k) < from) !== (i < to) ? [[k, i < to ? 'before' : 'after']] : [],
    );
    const sha256 = crypto.createHash('sha256').update(JSON.stringify(crossed)).digest('hex');
    if (crossed.length !== crossedCount || sha256 !== crossedSha256) {
      changedRanges.push(`  changed crossed range: ${key} (expected ${crossedCount} keys, ${crossedSha256}; got ${crossed.length} keys, ${sha256})`);
    }
  }
  const mismatches = unexpected.length + stale.length + missing.length + changedRanges.length;
  const examples = [
    ...(process.env.CSS_ORDER_ALL ? moved : unexpected.slice(0, 8)).map((k) => `  moved: ${k}`),
    ...stale.map((k) => `  stale allow entry: ${k}`),
    ...missing.map(({ key }) => `  missing expected move: ${key}`),
    ...changedRanges,
  ];
  const removed = base.length - commonBase.length;
  const added = head.length - commonHead.length;
  console.log(
    `${bundle}/vanguard.css vs ${baseline.package}@${baseline.version}: common rules ${commonBase.length}, ` +
      `rules out of order ${moved.length} (allowed ${moved.length - unexpected.length - changedRanges.length}, ` +
      `unexpected ${unexpected.length}, stale allow ${stale.length}, missing expected ${missing.length}, ` +
      `changed crossed ranges ${changedRanges.length}); removed ${removed}, added ${added}`,
  );
  for (const e of examples) console.log(e);
  if (mismatches) failed = true;
}
process.exit(failed ? 1 : 0);
