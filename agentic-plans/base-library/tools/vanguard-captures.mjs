#!/usr/bin/env node
// Vanguard capture list for pixel-sweep.mjs (BL 02 §4): every story of a static Storybook's index.json × the five
// Vanguard setups, with the expected story identity per capture (the probe asserts the setup).
//
// Usage:
//   node agentic-plans/base-library/tools/vanguard-captures.mjs --index <storybook-static/index.json | URL>
//        --out <captures.json> [--repo <Vanguard checkout the build came from; default cwd>]
//        [--setups hostless-classic,hostless-designLanguage,hostless-default,host-storybook,host-directChannelShipped]
//        [--filter <regex on story id>] [--sample <n, evenly spaced>] [--limit <n>]
//        [--blank-control-out <file>]
//
// Setups (02 §4): hostless × looks classic, designLanguage, default (stock theming.css off); host themes storybook
// (stock theming.css, classic) and directChannelShipped (stock off, .storybook/rc-themes/direct-channel.css, classic;
// src/test-utils/host-themes/host-themes.ts:26). All light. Applied and asserted by vanguard-pixel-probe.mjs, which
// also recreates the dev server's theming.css owner element in the static build; directChannelShipped goes through
// the preview's own Host theme global (globals=hostTheme:direct-channel).
// Pins (a story that sets the look, the scheme or the stock sheet itself) are reviewed data (vanguard-at-rest.data.mjs
// PINS, per story and setup): the probe accepts a deviation from the setup only when it is exactly the reviewed pin.
// `record: ['html', 'body']` makes the final attributes part of the identity both sides must share.
//
// Busy at rest (review m0-part2b finding 14): every capture carries busySelectors = the shared rule
// (vanguard-at-rest.data.mjs BUSY_SELECTORS: Vanguard's Skeleton, Loader and loader slots, MUI skeleton and
// indeterminate progress), so pixel-sweep checks them too; allowBusy is set only for a story and setup the measured
// BUSY_AT_REST table lists with busy indicators. The probe checks both fields against the table it imports and counts
// the indicators exactly. (Until 2026-12-16 a story-id name match — /loading|pending|…/, "spending" matched "pending",
// "not-loading" matched "loading" — set allowBusy for 805 captures and switched every busy check off.)
// Declared viewports (finding 8): a story that sets the Storybook viewport global is captured at that size
// (VIEWPORTS, measured at run time; the probe asserts it); every other story at the list's default 1280×800.
// Blank at rest (finding 8): BLANK_AT_REST lists, per story and setup, the stories that are blank on purpose, with the
// reason and the colour the control image has; the probe holds every other capture to a visible subject.
// --blank-control-out writes those capture ids for pixel-sweep's --blank-control, schema pixel-sweep-blanks/1
// ({ reviewed: { by, at }, ids: { id: { color, story, setup, cause, reason } } }); reviewed comes from
// BLANK_AT_REST_REVIEW.reviewed and stays null until a person has reviewed the list (pixel-sweep refuses it then).
// The list declares gate.requiredHooks (setup, context, assert): pixel-sweep refuses a probe without them.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { BLANK_AT_REST, BLANK_AT_REST_REVIEW, BUSY_AT_REST, BUSY_SELECTORS, DEFAULT_VIEWPORT, VIEWPORTS } from './vanguard-at-rest.data.mjs';

const argv = process.argv.slice(2);
const flag = (n) => { const i = argv.indexOf(n); return i === -1 ? undefined : argv[i + 1]; };
if (argv.includes('--help') || !flag('--index') || !flag('--out')) {
  console.log('usage: vanguard-captures.mjs --index <index.json|URL> --out <captures.json> [--repo <dir>] [--setups a,b] [--filter re] [--sample n] [--limit n] [--blank-control-out <file>]');
  process.exit(argv.includes('--help') ? 0 : 2);
}

export const SETUPS = {
  'hostless-classic': { stock: 'off', host: null, look: 'classic' },
  'hostless-designLanguage': { stock: 'off', host: null, look: 'designLanguage' },
  'hostless-default': { stock: 'off', host: null, look: 'default' },
  'host-storybook': { stock: 'on', host: null, look: 'classic' },
  'host-directChannelShipped': { stock: 'off', host: 'direct-channel', look: 'classic', globals: 'hostTheme:direct-channel' },
};
const DATA_FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'vanguard-at-rest.data.mjs');
/** allowBusy for a story and setup: only when the measured table lists busy indicators for exactly that pair. */
export const allowBusyFor = (story, setup) => (Object.keys(BUSY_AT_REST[story]?.setups?.[setup]?.busy ?? {}).length ? true : undefined);
// stories whose subject is the error fallback (Vanguard's ErrorBoundary): the fallback is content there, not a crash
const ERROR_SUBJECT = /error-?boundary/i;

const indexSrc = flag('--index');
const raw = /^https?:/.test(indexSrc) ? Buffer.from(await (await fetch(indexSrc)).arrayBuffer()) : fs.readFileSync(indexSrc);
const index = JSON.parse(raw.toString('utf8'));
const repo = path.resolve(flag('--repo') ?? process.cwd());
const setupNames = (flag('--setups') ?? Object.keys(SETUPS).join(',')).split(',');
for (const s of setupNames) if (!SETUPS[s]) { console.error(`unknown setup ${s}; known: ${Object.keys(SETUPS).join(', ')}`); process.exit(2); }

let stories = Object.values(index.entries ?? index.stories ?? {}).filter((e) => (e.type ?? 'story') === 'story');
stories.sort((a, b) => (a.id < b.id ? -1 : 1));
const totalStories = stories.length;
if (flag('--filter')) { const re = new RegExp(flag('--filter')); stories = stories.filter((s) => re.test(s.id)); }
if (flag('--sample')) { const n = Number(flag('--sample')); const step = stories.length / n; stories = Array.from({ length: Math.min(n, stories.length) }, (_, i) => stories[Math.floor(i * step)]); }
if (flag('--limit')) stories = stories.slice(0, Number(flag('--limit')));

const captures = [];
for (const s of stories) {
  for (const name of setupNames) {
    const { globals, ...su } = SETUPS[name];
    captures.push({
      id: `${s.id}@${name}`, story: s.id, setup: name,
      ...(globals ? { globals } : {}),
      expect: { story: s.id },
      record: ['html', 'body'],
      allowBusy: allowBusyFor(s.id, name),
      busySelectors: BUSY_SELECTORS,
      ...(VIEWPORTS[s.id] ? { viewport: { width: VIEWPORTS[s.id].width, height: VIEWPORTS[s.id].height } } : {}),
      tags: ERROR_SUBJECT.test(s.id) ? [...(s.tags ?? []), 'expects-error'] : s.tags,
      probe: { ...su, scheme: 'light' },
    });
  }
}

const out = {
  version: 1, generator: 'vanguard-captures.mjs', createdAt: new Date().toISOString(),
  index: /^https?:/.test(indexSrc) ? indexSrc : path.resolve(indexSrc), indexSha256: createHash('sha256').update(raw).digest('hex'),
  repo, reviewedData: { file: DATA_FILE, sha256: createHash('sha256').update(fs.readFileSync(DATA_FILE)).digest('hex') }, storiesInIndex: totalStories, storiesListed: stories.length, setups: setupNames.map((n) => ({ name: n, ...SETUPS[n] })),
  gate: { requiredHooks: ['setup', 'context', 'assert'] },
  defaults: { viewport: DEFAULT_VIEWPORT, fullPage: true },
  captures,
};
fs.mkdirSync(path.dirname(path.resolve(flag('--out'))), { recursive: true });
fs.writeFileSync(flag('--out'), JSON.stringify(out, null, 2) + '\n');
console.log(`stories in index: ${totalStories}; listed: ${stories.length}; setups: ${setupNames.length}; captures: ${captures.length}`);
console.log(`allowBusy: ${captures.filter((c) => c.allowBusy).length} captures of ${new Set(captures.filter((c) => c.allowBusy).map((c) => c.story)).size} stories (vanguard-at-rest.data.mjs BUSY_AT_REST)`);
const blank = captures.filter((c) => BLANK_AT_REST[c.story]?.setups?.includes(c.setup));
console.log(`reviewed blank: ${blank.length} captures of ${new Set(blank.map((c) => c.story)).size} stories (BLANK_AT_REST)`);
if (flag('--blank-control-out')) {
  const file = path.resolve(flag('--blank-control-out'));
  const reviewed = BLANK_AT_REST_REVIEW?.reviewed?.by && BLANK_AT_REST_REVIEW?.reviewed?.at ? BLANK_AT_REST_REVIEW.reviewed : null;
  fs.writeFileSync(file, JSON.stringify({
    schema: 'pixel-sweep-blanks/1', generator: 'vanguard-captures.mjs', source: out.reviewedData, reviewed,
    ids: Object.fromEntries(blank.map((c) => { const e = BLANK_AT_REST[c.story]; return [c.id, { color: e.colors?.[c.setup] ?? null, story: c.story, setup: c.setup, cause: e.cause, reason: e.reason }]; })),
  }, null, 2) + '\n');
  console.log(`blank control list: ${blank.length} ids → ${file}${reviewed ? '' : ' (NOT reviewed yet: BLANK_AT_REST_REVIEW.reviewed is empty, pixel-sweep refuses the file until a person fills it)'}`);
}
console.log(`→ ${path.resolve(flag('--out'))}`);
