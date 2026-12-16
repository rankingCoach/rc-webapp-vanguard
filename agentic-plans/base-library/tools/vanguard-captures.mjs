#!/usr/bin/env node
// Vanguard capture list for pixel-sweep.mjs (BL 02 §4): every story of a static Storybook's index.json × the five
// Vanguard setups, with the expected story identity per capture (the probe asserts the setup).
//
// Usage:
//   node agentic-plans/base-library/tools/vanguard-captures.mjs --index <storybook-static/index.json | URL>
//        --out <captures.json> [--repo <Vanguard checkout the build came from; default cwd>]
//        [--setups hostless-classic,hostless-designLanguage,hostless-default,host-storybook,host-directChannelShipped]
//        [--filter <regex on story id>] [--sample <n, evenly spaced>] [--limit <n>]
//
// Setups (02 §4): hostless × looks classic, designLanguage, default (stock theming.css off); host themes storybook
// (stock theming.css, classic) and directChannelShipped (stock off, .storybook/rc-themes/direct-channel.css, classic;
// src/test-utils/host-themes/host-themes.ts:26). All light. Applied and asserted by vanguard-pixel-probe.mjs, which
// also recreates the dev server's theming.css owner element in the static build; directChannelShipped goes through
// the preview's own Host theme global (globals=hostTheme:direct-channel).
// Pins (a story that sets the look, the scheme or the stock sheet itself) are detected by the probe at run time and
// recorded; nothing is guessed from the story source. `record: ['html', 'body']` makes the final attributes part of
// the identity both sides must share.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

const argv = process.argv.slice(2);
const flag = (n) => { const i = argv.indexOf(n); return i === -1 ? undefined : argv[i + 1]; };
if (argv.includes('--help') || !flag('--index') || !flag('--out')) {
  console.log('usage: vanguard-captures.mjs --index <index.json|URL> --out <captures.json> [--repo <dir>] [--setups a,b] [--filter re] [--sample n] [--limit n]');
  process.exit(argv.includes('--help') ? 0 : 2);
}

export const SETUPS = {
  'hostless-classic': { stock: 'off', host: null, look: 'classic' },
  'hostless-designLanguage': { stock: 'off', host: null, look: 'designLanguage' },
  'hostless-default': { stock: 'off', host: null, look: 'default' },
  'host-storybook': { stock: 'on', host: null, look: 'classic' },
  'host-directChannelShipped': { stock: 'off', host: 'direct-channel', look: 'classic', globals: 'hostTheme:direct-channel' },
};
const BUSY_SUBJECT = /(skeleton|spinner|loader|loading|progress|busy|placeholder|aiorb|pending|saving)/i;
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
      allowBusy: BUSY_SUBJECT.test(s.id) || undefined,
      tags: ERROR_SUBJECT.test(s.id) ? [...(s.tags ?? []), 'expects-error'] : s.tags,
      probe: { ...su, scheme: 'light' },
    });
  }
}

const out = {
  version: 1, generator: 'vanguard-captures.mjs', createdAt: new Date().toISOString(),
  index: /^https?:/.test(indexSrc) ? indexSrc : path.resolve(indexSrc), indexSha256: createHash('sha256').update(raw).digest('hex'),
  repo, storiesInIndex: totalStories, storiesListed: stories.length, setups: setupNames.map((n) => ({ name: n, ...SETUPS[n] })),
  defaults: { viewport: { width: 1280, height: 800 }, fullPage: true },
  captures,
};
fs.mkdirSync(path.dirname(path.resolve(flag('--out'))), { recursive: true });
fs.writeFileSync(flag('--out'), JSON.stringify(out, null, 2) + '\n');
console.log(`stories in index: ${totalStories}; listed: ${stories.length}; setups: ${setupNames.length}; captures: ${captures.length}`);
console.log(`allowBusy: ${captures.filter((c) => c.allowBusy).length / setupNames.length} stories`);
console.log(`→ ${path.resolve(flag('--out'))}`);
