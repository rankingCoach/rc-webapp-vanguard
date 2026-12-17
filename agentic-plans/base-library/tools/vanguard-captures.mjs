#!/usr/bin/env node
// Vanguard capture list for pixel-sweep.mjs (BL 02 §4): every story of a static Storybook's index.json × the five
// Vanguard setups, with the expected story identity per capture (the probe asserts the setup).
//
// Usage:
//   node agentic-plans/base-library/tools/vanguard-captures.mjs --index <storybook-static/index.json | URL>
//        --out <captures.json> [--blank-control-out <file>]
//        [--setups a,b] [--filter <regex on story id>] [--sample <n, evenly spaced>] [--limit <n>]   (diagnostic only)
//   node agentic-plans/base-library/tools/vanguard-captures.mjs --verify <captures.json> --index <index.json | URL>
//
// Setups (02 §4) are the table SETUPS of vanguard-at-rest.data.mjs: hostless × looks classic, designLanguage, default
// (stock theming.css off); host themes storybook (stock theming.css, classic) and directChannelShipped (stock off,
// .storybook/rc-themes/direct-channel.css, classic; src/test-utils/host-themes/host-themes.ts:26). All light. The
// probe applies the setup of a capture's NAME from that table and fails a capture whose list fields disagree.
//
// Every per-capture field the probe checks comes from vanguard-pixel-probe.mjs listFieldsFor (one function for both):
// probe { stock, host, look, scheme, listScope, reviewedDataSha256 }, globals, allowBusy, busySelectors, the tag
// expects-error, the viewport (VIEWPORTS), and steps [{ probe: 'fontsAtRest' }] (the probe's font-rebuild step: see
// vanguard-pixel-probe.mjs steps).
//   - listScope is 'full' only for a list of every story of the index in every setup. --setups, --filter, --sample and
//     --limit write listScope 'partial: …': such a list is diagnostic, every capture of it is invalid (review m0-part2c
//     finding 14), and its spec digests differ from the full list's, so it cannot stand in for a part of it.
//   - reviewedDataSha256 is the sha256 of vanguard-at-rest.data.mjs; the probe requires the one it imports (finding 15).
//   - allowBusy: only for a story and setup whose BUSY_AT_REST entry lists indicators pixel-sweep's own rule counts;
//     the probe counts them exactly (no name match: part 2b finding 14).
//   - expects-error: only for the stories of EXPECTS_ERROR (reviewed from their source; no name match: finding 24).
// The output is deterministic (no time, no absolute path): the same index and data give the same bytes, so a list can
// be regenerated and compared instead of copied. --verify rebuilds the full canonical list from the index and the data
// and compares it with the file byte for byte, and checks the inventory: every story of the index in every setup
// exactly once.
//
// Blank at rest (finding 8): BLANK_AT_REST lists, per story and setup, the stories that are blank on purpose, with the
// reason and the colour the control image has. --blank-control-out writes those capture ids for pixel-sweep's
// --blank-control, schema pixel-sweep-blanks/1 ({ reviewed: { by, at }, ids: { id: { color, story, setup, cause,
// reason } } }); reviewed comes from BLANK_AT_REST_REVIEW.reviewed and stays null until a person has reviewed the list
// (pixel-sweep refuses it then).
//
// The list carries inventory { kind: 'storybook-index', complete, setups } (pixel-sweep checks it against the served
// build's index.json) and gate.requiredHooks inputs, setup, context, assert (pixel-sweep's probe-inputs contract).
//
// Outputs (finding 30): --out and --blank-control-out must be two different new files, neither may be the index or a
// hard link to it, and their nearest existing parent directories are resolved before anything is written.
// Exit: 0 written / verified, 1 verify found a difference, 2 usage error.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { BLANK_AT_REST, BLANK_AT_REST_REVIEW, DEFAULT_VIEWPORT, SETUPS, VIEWPORTS } from './vanguard-at-rest.data.mjs';
import { DATA_SHA256, listFieldsFor, STEPS } from './vanguard-pixel-probe.mjs';

const argv = process.argv.slice(2);
const flag = (n) => { const i = argv.indexOf(n); return i === -1 ? undefined : argv[i + 1]; };
const usage = (msg) => { if (msg) console.error(msg); console.log('usage: vanguard-captures.mjs --index <index.json|URL> --out <captures.json> [--blank-control-out <file>] [--setups a,b] [--filter re] [--sample n] [--limit n]\n       vanguard-captures.mjs --verify <captures.json> --index <index.json|URL>'); process.exit(msg ? 2 : 0); };
if (argv.includes('--help')) usage();
if (!flag('--index') || (!flag('--out') && !flag('--verify'))) usage('--index and --out (or --verify) are required');

const sha256 = (b) => createHash('sha256').update(b).digest('hex');
const indexSrc = flag('--index');
const raw = /^https?:/.test(indexSrc) ? Buffer.from(await (await fetch(indexSrc)).arrayBuffer()) : fs.readFileSync(indexSrc);
const index = JSON.parse(raw.toString('utf8'));
const allStories = Object.values(index.entries ?? index.stories ?? {}).filter((e) => (e.type ?? 'story') === 'story').sort((a, b) => (a.id < b.id ? -1 : 1));

/** The list for a selection; the full list when sel is empty. */
export function buildList(sel = {}) {
  const setupNames = sel.setups ?? Object.keys(SETUPS);
  for (const s of setupNames) if (!SETUPS[s]) usage(`unknown setup ${s}; known: ${Object.keys(SETUPS).join(', ')}`);
  let stories = allStories;
  if (sel.filter) { const re = new RegExp(sel.filter); stories = stories.filter((s) => re.test(s.id)); }
  if (sel.sample) { const n = Number(sel.sample); const step = stories.length / n; stories = Array.from({ length: Math.min(n, stories.length) }, (_, i) => stories[Math.floor(i * step)]); }
  if (sel.limit) stories = stories.slice(0, Number(sel.limit));
  const parts = Object.entries(sel).filter(([, v]) => v !== undefined).map(([k, v]) => `--${k} ${Array.isArray(v) ? v.join(',') : v}`);
  const listScope = parts.length ? `partial: ${parts.join(' ')}` : 'full';
  const captures = [];
  for (const s of stories) {
    for (const name of setupNames) {
      const f = listFieldsFor(s.id, name);
      const tags = [...(s.tags ?? []).filter((t) => t !== 'expects-error'), ...(f.expectsError ? ['expects-error'] : [])];
      captures.push({
        id: `${s.id}@${name}`, story: s.id, setup: name,
        ...(f.globals ? { globals: f.globals } : {}),
        expect: { story: s.id },
        steps: STEPS,
        record: ['html', 'body'],
        ...(f.allowBusy ? { allowBusy: true } : {}),
        busySelectors: f.busySelectors,
        ...(VIEWPORTS[s.id] ? { viewport: { width: VIEWPORTS[s.id].width, height: VIEWPORTS[s.id].height } } : {}),
        tags,
        probe: { ...f.probe, listScope },
      });
    }
  }
  return {
    version: 2, generator: 'vanguard-captures.mjs', listScope,
    indexSha256: sha256(raw), reviewedDataSha256: DATA_SHA256,
    storiesInIndex: allStories.length, storiesListed: stories.length, setups: setupNames.map((n) => ({ name: n, ...SETUPS[n] })),
    gate: { requiredHooks: ['inputs', 'setup', 'context', 'assert'] },
    // pixel-sweep checks this against the served build's index.json: a gate run needs complete: true, i.e. every story
    // of the index in every setup listed; a list made with a selection is incomplete and never gates
    inventory: { kind: 'storybook-index', complete: listScope === 'full', setups: setupNames },
    defaults: { viewport: DEFAULT_VIEWPORT, fullPage: true },
    captures,
  };
}
const serialise = (list) => `${JSON.stringify(list, null, 2)}\n`;

if (flag('--verify')) {
  const file = flag('--verify'); const problems = [];
  const text = fs.readFileSync(file, 'utf8'); const list = JSON.parse(text);
  const canonical = buildList();
  const ids = new Set(); for (const c of list.captures ?? []) { if (ids.has(c.id)) problems.push(`duplicate id ${c.id}`); ids.add(c.id); }
  const want = new Set(canonical.captures.map((c) => c.id));
  const missing = [...want].filter((i) => !ids.has(i)), extra = [...ids].filter((i) => !want.has(i));
  if (missing.length) problems.push(`${missing.length} capture(s) of the index × setups missing, e.g. ${missing.slice(0, 3).join(', ')}`);
  if (extra.length) problems.push(`${extra.length} capture(s) not in the index × setups, e.g. ${extra.slice(0, 3).join(', ')}`);
  if (list.listScope !== 'full') problems.push(`list scope ${JSON.stringify(list.listScope)}: not a full list`);
  if (text !== serialise(canonical)) {
    const byId = new Map(canonical.captures.map((c) => [c.id, JSON.stringify(c)]));
    const changed = (list.captures ?? []).filter((c) => byId.has(c.id) && byId.get(c.id) !== JSON.stringify(c)).map((c) => c.id);
    problems.push(`the file differs from the canonical list for this index and data${changed.length ? `: ${changed.length} capture(s) changed, e.g. ${changed.slice(0, 3).join(', ')}` : ' (header or order)'}`);
  }
  console.log(problems.length ? `verify: ${file}: ${problems.length} problem(s)\n  ${problems.join('\n  ')}` : `verify: ${file}: the canonical full list (${canonical.captures.length} captures, ${allStories.length} stories × ${Object.keys(SETUPS).length} setups) for index ${canonical.indexSha256.slice(0, 12)} and data ${DATA_SHA256.slice(0, 12)}`);
  process.exit(problems.length ? 1 : 0);
}

// ── outputs: two different new files, neither the index nor a link to it (finding 30) ──
const realTarget = (f) => { const abs = path.resolve(f); let dir = path.dirname(abs); const rest = [path.basename(abs)]; while (!fs.existsSync(dir)) { rest.unshift(path.basename(dir)); dir = path.dirname(dir); } return path.join(fs.realpathSync(dir), ...rest); };
const outs = [flag('--out'), flag('--blank-control-out')].filter(Boolean).map(realTarget);
if (outs.length === 2 && outs[0] === outs[1]) usage('--out and --blank-control-out name the same file');
const indexReal = /^https?:/.test(indexSrc) ? null : fs.realpathSync(indexSrc); const indexIno = indexReal ? fs.statSync(indexReal).ino : null;
for (const o of outs) {
  if (o === indexReal) usage(`output ${o} is the index`);
  if (fs.existsSync(o)) usage(`output ${o} exists; outputs are written only as new files`);
}
const sel = { setups: flag('--setups')?.split(','), filter: flag('--filter'), sample: flag('--sample'), limit: flag('--limit') };
const out = buildList(sel);
for (const o of outs) { fs.mkdirSync(path.dirname(o), { recursive: true }); }
fs.writeFileSync(outs[0], serialise(out), { flag: 'wx' });
if (indexIno !== null && fs.statSync(outs[0]).ino === indexIno) usage('output shares the index inode');
const captures = out.captures;
console.log(`stories in index: ${allStories.length}; listed: ${out.storiesListed}; setups: ${out.setups.length}; captures: ${captures.length}; scope: ${out.listScope}`);
console.log(`allowBusy: ${captures.filter((c) => c.allowBusy).length} captures of ${new Set(captures.filter((c) => c.allowBusy).map((c) => c.story)).size} stories (vanguard-at-rest.data.mjs BUSY_AT_REST)`);
const blank = captures.filter((c) => BLANK_AT_REST[c.story]?.setups?.includes(c.setup));
console.log(`listed blank: ${blank.length} captures of ${new Set(blank.map((c) => c.story)).size} stories (BLANK_AT_REST)`);
if (outs[1]) {
  const reviewed = BLANK_AT_REST_REVIEW?.reviewed?.by && BLANK_AT_REST_REVIEW?.reviewed?.at ? BLANK_AT_REST_REVIEW.reviewed : null;
  fs.writeFileSync(outs[1], `${JSON.stringify({
    schema: 'pixel-sweep-blanks/1', generator: 'vanguard-captures.mjs', reviewedDataSha256: DATA_SHA256, listScope: out.listScope, reviewed,
    ids: Object.fromEntries(blank.map((c) => { const e = BLANK_AT_REST[c.story]; return [c.id, { color: e.colors?.[c.setup] ?? null, story: c.story, setup: c.setup, cause: e.cause, reason: e.reason }]; })),
  }, null, 2)}\n`, { flag: 'wx' });
  console.log(`blank control list: ${blank.length} ids → ${outs[1]}${reviewed ? '' : ' (NOT reviewed yet: BLANK_AT_REST_REVIEW.reviewed is empty, pixel-sweep refuses the file until a person fills it)'}`);
}
console.log(`→ ${outs[0]}`);
