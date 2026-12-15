#!/usr/bin/env node
// Vanguard capture list for pixel-sweep.mjs (BL 02 §4): every story of a static Storybook's index.json × the five
// Vanguard setups, with the expected identity per capture, plus the list of stories that pin globals, the look or
// the stock sheet themselves (their attributes are recorded and compared across sides instead of asserted).
//
// Usage:
//   node agentic-plans/base-library/tools/vanguard-captures.mjs --index <storybook-static/index.json | URL>
//        --out <captures.json> [--repo <Vanguard checkout the build came from; default cwd>]
//        [--setups hostless-classic,hostless-designLanguage,hostless-default,host-storybook,host-directChannelShipped]
//        [--filter <regex on story id>] [--sample <n, evenly spaced>] [--limit <n>]
//
// Setups (02 §4): hostless × looks classic, designLanguage, default (theming.css removed); host themes storybook
// (stock theming.css, classic) and directChannelShipped (theming.css removed, .storybook/rc-themes/direct-channel.css
// added, classic; src/test-utils/host-themes/host-themes.ts:26). All light. Applied by vanguard-pixel-probe.mjs.
// Pins are found per story FILE (the CSF source of importPath): a file that mentions `globals:` pins globals for
// all its stories; data-design-language / VanguardThemeProvider / `designLanguage: true` pin the look;
// withoutStorybookTheme / applyHostTheme / host-themes pin the stock sheet. Coarse on purpose: a pin only turns an
// assertion into a recorded value that must be equal on both sides.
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
  'host-directChannelShipped': { stock: 'off', host: 'direct-channel', look: 'classic' },
};
const LOOK_ATTR = { classic: null, designLanguage: '', default: 'default' };
const BUSY_SUBJECT = /(skeleton|spinner|loader|loading|progress|busy|placeholder|aiorb)/i;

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

const pinCache = new Map();
const pinsOf = (importPath) => {
  if (pinCache.has(importPath)) return pinCache.get(importPath);
  const f = path.join(repo, importPath); const pins = [];
  if (fs.existsSync(f)) {
    const src = fs.readFileSync(f, 'utf8');
    if (/\bglobals\s*:/.test(src)) pins.push('globals');
    if (/data-design-language|VanguardThemeProvider|designLanguage\s*:\s*true/.test(src)) pins.push('look');
    if (/withoutStorybookTheme|applyHostTheme|data-rc-host-theme|host-themes/.test(src)) pins.push('stock-sheet');
  } else pins.push('source-missing');
  pinCache.set(importPath, pins); return pins;
};

const captures = []; const pinned = [];
for (const s of stories) {
  const pins = pinsOf(s.importPath);
  if (pins.length) pinned.push({ story: s.id, importPath: s.importPath, pins });
  for (const name of setupNames) {
    const su = SETUPS[name];
    const html = pins.includes('globals') || pins.includes('source-missing') ? {} : { 'data-color-scheme': 'light' };
    const body = pins.includes('look') || pins.includes('source-missing') ? {} : { 'data-design-language': LOOK_ATTR[su.look] };
    const attributes = {}; if (Object.keys(html).length) attributes.html = html; if (Object.keys(body).length) attributes.body = body;
    captures.push({
      id: `${s.id}@${name}`, story: s.id, setup: name,
      expect: { story: s.id, attributes },
      record: ['html', 'body'],
      allowBusy: BUSY_SUBJECT.test(s.id) || undefined,
      tags: s.tags,
      probe: { ...su, scheme: 'light', pins },
    });
  }
}

const out = {
  version: 1, generator: 'vanguard-captures.mjs', createdAt: new Date().toISOString(),
  index: /^https?:/.test(indexSrc) ? indexSrc : path.resolve(indexSrc), indexSha256: createHash('sha256').update(raw).digest('hex'),
  repo, storiesInIndex: totalStories, storiesListed: stories.length, setups: setupNames.map((n) => ({ name: n, ...SETUPS[n] })),
  defaults: { viewport: { width: 1280, height: 800 }, fullPage: true },
  pinned, captures,
};
fs.mkdirSync(path.dirname(path.resolve(flag('--out'))), { recursive: true });
fs.writeFileSync(flag('--out'), JSON.stringify(out, null, 2) + '\n');
const byPin = {}; for (const p of pinned) for (const k of p.pins) byPin[k] = (byPin[k] ?? 0) + 1;
console.log(`stories in index: ${totalStories}; listed: ${stories.length}; setups: ${setupNames.length}; captures: ${captures.length}`);
console.log(`stories with pins: ${pinned.length} (${Object.entries(byPin).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'}); allowBusy: ${captures.filter((c) => c.allowBusy).length / setupNames.length} stories`);
console.log(`→ ${path.resolve(flag('--out'))}`);
