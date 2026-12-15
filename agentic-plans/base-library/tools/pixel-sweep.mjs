#!/usr/bin/env node
// Pixel gate (master plan 02 §4): screenshots of a capture list with identity and readiness assertions per capture,
// exclusions frozen from two control passes, and a threshold-0 comparison of two sides.
//
// One tool, three uses: Vanguard stories, rc-webapp stories, Dineful pages. Run it from the repository whose
// Playwright must be used (it resolves `playwright`, then `@playwright/test`, from the current directory).
// Full contract (capture list, probe module, outputs): pixel-sweep.README.md beside this file, or `--help`.
//
// PNG decoding and encoding is done here with node:zlib (no new dependency): Chromium screenshots are 8-bit
// RGB/RGBA PNGs; other formats are refused, never guessed.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import http from 'node:http';
import zlib from 'node:zlib';
import fs from 'node:fs';
import path from 'node:path';

const HELP = `pixel-sweep.mjs — pixel gate (BL 02 §4)

Usage (run from the repository whose Playwright is used):
  node <BL>/tools/pixel-sweep.mjs [capture] --list <captures.json> --out <dir> (--static-dir <dir> | --base-url <url>)
        [--passes 1|2] [--probe <module.mjs>] [--probe-opt key=value]... [--probe-options <file.json>]
        [--build-id <string>] [--build-id-file <archive or lockfile>] [--fingerprint-path <url path>]...
        [--workers 1] [--viewport 1280x800] [--fixed-time 2026-01-15T12:00:00.000Z] [--timeout 30000]
        [--filter <regex on capture id>] [--limit <n>] [--block-external]
        [--exclusions <frozen.json> --against <control pass dir>]
  node pixel-sweep.mjs exclusions --a <pass dir> --b <pass dir> --out <exclusions.json> [--tile 16]
  node pixel-sweep.mjs compare --control <pass dir> --candidate <pass dir> --out <dir> [--exclusions <frozen.json>]

capture     Captures every entry of the list, once per pass, into <out>/pass-<n>/ (PNG per valid capture, pass.json).
            With --passes 2 it then computes <out>/exclusions.json from pass-1 against pass-2 (same side).
            With --against it then compares pass-1 against that control pass (into <out>/compare/).
            Exit 1 when any capture is invalid, the build identity changed during the run, or a comparison fails.
exclusions  Exclusion list from two passes of the SAME side (the control): capture id, story id, differing region
            (tiles of --tile px merged into rectangles) and pixel count. Exit 1 when a pass has invalid captures,
            the inventories differ, or the two passes have different build identities.
compare     Control against candidate. Inventory must be identical; invalid captures are never compared (they fail);
            identical PNG bytes pass; otherwise differing pixels are counted at threshold 0 (any channel differs, no
            anti-aliasing allowance) outside the frozen exclusions. Writes report.json, report.html (differences
            sorted by size) and a three-panel PNG per difference. Exit 1 on any failure. This is the gate's --check.

Capture list (JSON): an array, or { "version": 1, "defaults": {...}, "captures": [...] }. Each capture:
  id          unique string (required). Inventory key on both sides.
  story       Storybook story id → <base>/iframe.html?id=<story>&viewMode=story[&globals=<globals>][&args=<args>]
  url         path or absolute URL (instead of story)
  globals     Storybook globals string, e.g. "rcTheme:strato;rcColorScheme:light"
  setup       setup name (free text, recorded; the probe decides what it means)
  expect      { "story": id (default: story), "url": path (default: url's path+search),
                "attributes": { "html"|"body"|<selector>: { "<attr>": "value" | null (absent) | true (present) } },
                "classes": { "html"|"body"|<selector>: { "<class>": true | false } },
                "text": [ "must be visible somewhere" ], "selector": "must exist" }
  record      [ "html", "body", ... ] elements whose attributes are recorded (not asserted) and must be equal on
              both sides (use it for captures that pin their own globals)
  steps       [ { "goto": url } | { "click": sel } | { "hover": sel } | { "press": key, "selector"?: sel }
                | { "fill": sel, "value": text } | { "waitFor": sel } | { "waitForUrl": substring }
                | { "clientNavigate": url } | { "evaluate": "js expression" } | { "wait": ms } | { "probe": name, ... } ]
              Without steps (or when steps[0] is not goto) the tool first hard-loads story/url. "clientNavigate"
              clicks a[href=url] when present, else next.router.push(url), else history.pushState + popstate.
  viewport    { "width": 1280, "height": 800 }   fullPage (default true)   region: selector to clip to
  mask        [ selectors painted over ]   colorScheme "light" | "dark" (emulated media)
  allowBusy   true when a spinner/skeleton/progress state is the subject   busySelectors [ extra selectors ]
  requests    [ substrings of URLs that must have completed ]   ignoreRequests [ substrings never waited for ]
  tags        [ free strings, recorded; probes may read them ]   probe { free object for the probe }

Probe module (--probe): default export (or named exports) with any of
  setup({ options, outDir, log })                      once per run; its return value is "state" below
  context({ context, capture, state, options })        per capture, on a fresh BrowserContext (seed, routes, init)
  page({ page, capture, state, options })               per capture, before the first navigation
  steps: { <name>({ page, capture, step, state }) }     custom steps ({ "probe": "<name>" })
  assert({ page, capture, state, options })             after readiness: return { problems: [], identity: {} }
  teardown({ state })                                   once per run
A problem makes the capture invalid. identity is recorded and must be equal on both sides.

Outputs: <out>/pass-<n>/pass.json (meta: build identity, fingerprint before/after, Playwright and browser version,
viewport, clock; per capture: valid, problems, identity, sha256, size, ms, requests, fonts), <out>/pass-<n>/png/,
<out>/exclusions.json, <out>/compare/report.json + report.html + diff/*.png.
Determinism: reduced motion, animation/transition none, carets hidden, Date fixed at --fixed-time from before the
first navigation, two animation frames, then the clock paused before the shot. Concurrency: --workers (default 1).
`;

// ───────────────────────────── arguments ─────────────────────────────
const argv = process.argv.slice(2);
if (argv.includes('--help') || argv.includes('-h')) { process.stdout.write(HELP); process.exit(0); }
const MODES = ['capture', 'exclusions', 'compare'];
const mode = MODES.includes(argv[0]) ? argv.shift() : 'capture';
const multi = new Set(['--probe-opt', '--fingerprint-path']);
const args = {};
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (!a.startsWith('--')) die(`unexpected argument ${a} (see --help)`);
  const boolFlags = ['--block-external'];
  if (boolFlags.includes(a)) { args[a] = true; continue; }
  const v = argv[++i];
  if (v === undefined) die(`${a} needs a value`);
  if (multi.has(a)) (args[a] ??= []).push(v); else args[a] = v;
}
function die(msg) { console.error(`pixel-sweep: ${msg}`); process.exit(2); }
const log = (...m) => console.error('[pixel-sweep]', ...m);

// ───────────────────────────── PNG (node:zlib) ─────────────────────────────
const PNG_SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
export function decodePng(buf) {
  if (!buf.subarray(0, 8).equals(PNG_SIG)) throw new Error('not a PNG');
  let off = 8, ihdr, plte, trns; const idat = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off); const type = buf.toString('latin1', off + 4, off + 8);
    const data = buf.subarray(off + 8, off + 8 + len); off += 12 + len;
    if (type === 'IHDR') ihdr = { width: data.readUInt32BE(0), height: data.readUInt32BE(4), depth: data[8], color: data[9], interlace: data[12] };
    else if (type === 'PLTE') plte = data; else if (type === 'tRNS') trns = data;
    else if (type === 'IDAT') idat.push(data); else if (type === 'IEND') break;
  }
  if (!ihdr) throw new Error('PNG without IHDR');
  const { width, height, depth, color, interlace } = ihdr;
  const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[color];
  if (depth !== 8 || interlace !== 0 || !channels) throw new Error(`unsupported PNG (depth ${depth}, colour type ${color}, interlace ${interlace})`);
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const bpp = channels, stride = width * bpp;
  const px = Buffer.alloc(stride * height); let prev = Buffer.alloc(stride);
  for (let y = 0; y < height; y++) {
    const f = raw[y * (stride + 1)]; const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const out = px.subarray(y * stride, (y + 1) * stride);
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? out[x - bpp] : 0, b = prev[x], c = x >= bpp ? prev[x - bpp] : 0;
      let v = line[x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      else if (f !== 0) throw new Error(`bad PNG filter ${f}`);
      out[x] = v & 255;
    }
    prev = out;
  }
  const rgba = Buffer.alloc(width * height * 4);
  for (let i = 0, j = 0; i < width * height; i++, j += 4) {
    const s = i * channels;
    if (color === 6) { rgba[j] = px[s]; rgba[j + 1] = px[s + 1]; rgba[j + 2] = px[s + 2]; rgba[j + 3] = px[s + 3]; }
    else if (color === 2) { rgba[j] = px[s]; rgba[j + 1] = px[s + 1]; rgba[j + 2] = px[s + 2]; rgba[j + 3] = 255; }
    else if (color === 0) { rgba[j] = rgba[j + 1] = rgba[j + 2] = px[s]; rgba[j + 3] = 255; }
    else if (color === 4) { rgba[j] = rgba[j + 1] = rgba[j + 2] = px[s]; rgba[j + 3] = px[s + 1]; }
    else { const k = px[s]; rgba[j] = plte[k * 3]; rgba[j + 1] = plte[k * 3 + 1]; rgba[j + 2] = plte[k * 3 + 2]; rgba[j + 3] = trns && k < trns.length ? trns[k] : 255; }
  }
  return { width, height, data: rgba };
}
export function encodePng({ width, height, data }) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) data.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  const chunk = (type, body) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(body.length);
    const tb = Buffer.concat([Buffer.from(type, 'latin1'), body]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(tb) >>> 0);
    return Buffer.concat([len, tb, crc]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([PNG_SIG, chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]);
}

// ───────────────────────────── comparison ─────────────────────────────
const inRects = (x, y, rects) => rects.some(([rx, ry, rw, rh]) => x >= rx && x < rx + rw && y >= ry && y < ry + rh);
/** Threshold 0: a pixel differs when any of R, G, B, A differs. Pixels inside `rects` are not counted. */
export function diffImages(a, b, rects = []) {
  if (a.width !== b.width || a.height !== b.height) return { sizeDiffers: true, differing: Math.max(a.width * a.height, b.width * b.height), excluded: 0, mask: null };
  const mask = new Uint8Array(a.width * a.height); let differing = 0, excluded = 0;
  for (let i = 0, p = 0; p < mask.length; p++, i += 4) {
    if (a.data[i] !== b.data[i] || a.data[i + 1] !== b.data[i + 1] || a.data[i + 2] !== b.data[i + 2] || a.data[i + 3] !== b.data[i + 3]) {
      if (rects.length && inRects(p % a.width, (p / a.width) | 0, rects)) { excluded++; continue; }
      mask[p] = 1; differing++;
    }
  }
  return { sizeDiffers: false, differing, excluded, mask, width: a.width, height: a.height };
}
/** Differing pixels as rectangles: tiles of `tile` px that contain a difference, merged along rows, then down. */
export function maskToRects(mask, width, height, tile = 16) {
  const tw = Math.ceil(width / tile), th = Math.ceil(height / tile); const hit = new Uint8Array(tw * th);
  for (let p = 0; p < mask.length; p++) if (mask[p]) hit[((p / width / tile) | 0) * tw + (((p % width) / tile) | 0)] = 1;
  let runs = [];
  for (let ty = 0; ty < th; ty++) for (let tx = 0; tx < tw; tx++) {
    if (!hit[ty * tw + tx]) continue; let e = tx; while (e + 1 < tw && hit[ty * tw + e + 1]) e++;
    runs.push({ x: tx, w: e - tx + 1, y: ty, h: 1 }); tx = e;
  }
  const merged = [];
  for (const r of runs) { const up = merged.find((m) => m.x === r.x && m.w === r.w && m.y + m.h === r.y); if (up) up.h++; else merged.push({ ...r }); }
  return merged.map((m) => [m.x * tile, m.y * tile, Math.min(m.w * tile, width - m.x * tile), Math.min(m.h * tile, height - m.y * tile)]);
}
/** Three panels: control | candidate | differences (red) over a faded control. */
export function threePanel(a, b, mask) {
  const gap = 8, w = a.width + b.width + Math.max(a.width, b.width) + gap * 2, h = Math.max(a.height, b.height);
  const out = { width: w, height: h, data: Buffer.alloc(w * h * 4, 0) };
  for (let i = 3; i < out.data.length; i += 4) { out.data[i - 3] = 255; out.data[i - 2] = 0; out.data[i - 1] = 255; out.data[i] = 255; }
  const blit = (img, ox) => { for (let y = 0; y < img.height; y++) img.data.copy(out.data, (y * w + ox) * 4, y * img.width * 4, (y + 1) * img.width * 4); };
  blit(a, 0); blit(b, a.width + gap);
  const ox = a.width + b.width + gap * 2;
  for (let y = 0; y < a.height; y++) for (let x = 0; x < a.width; x++) {
    const s = (y * a.width + x) * 4, d = (y * w + ox + x) * 4; const diff = mask ? mask[y * a.width + x] : 1;
    if (diff) { out.data[d] = 255; out.data[d + 1] = 0; out.data[d + 2] = 0; }
    else { const g = (a.data[s] * 0.3 + a.data[s + 1] * 0.59 + a.data[s + 2] * 0.11) | 0; const v = 255 - ((255 - g) >> 2); out.data[d] = out.data[d + 1] = out.data[d + 2] = v; }
    out.data[d + 3] = 255;
  }
  return out;
}

// ───────────────────────────── helpers ─────────────────────────────
const sha256 = (b) => createHash('sha256').update(b).digest('hex');
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const writeJson = (f, v) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(v, null, 2) + '\n'); };
const fileSafe = (id) => id.replace(/[^A-Za-z0-9._-]+/g, '_').slice(0, 150) + '-' + sha256(id).slice(0, 8);
const stableJson = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([p], [q]) => (p < q ? -1 : p > q ? 1 : 0))) : x));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const pad = (s, n) => String(s).padEnd(n);

function loadPlaywright() {
  const req = createRequire(path.join(process.cwd(), 'package.json'));
  for (const name of ['playwright', '@playwright/test', 'playwright-core']) {
    try { const mod = req(name); const ver = req(`${name}/package.json`).version; return { mod, name, version: ver, resolved: req.resolve(name) }; } catch { /* next */ }
  }
  die(`no playwright resolvable from ${process.cwd()} (run the tool from the repository whose Playwright it must use)`);
}

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf', '.ico': 'image/x-icon', '.map': 'application/json', '.txt': 'text/plain', '.wasm': 'application/wasm', '.mp4': 'video/mp4', '.webm': 'video/webm', '.mp3': 'audio/mpeg' };
function serveStatic(dir, port = 0) {
  const root = path.resolve(dir);
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      let p; try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400); res.end(); return; }
      let f = path.join(root, p); if (!f.startsWith(root)) { res.writeHead(403); res.end(); return; }
      try { if (fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); } catch { /* 404 below */ }
      fs.readFile(f, (e, body) => {
        if (e) { res.writeHead(404); res.end(); return; }
        res.writeHead(200, { 'content-type': MIME[path.extname(f).toLowerCase()] ?? 'application/octet-stream', 'cache-control': 'no-store' }); res.end(body);
      });
    });
    srv.listen(port, '127.0.0.1', () => resolve({ srv, url: `http://127.0.0.1:${srv.address().port}` }));
  });
}

function loadList(file) {
  const raw = readJson(file);
  const list = Array.isArray(raw) ? { captures: raw } : raw;
  const defaults = list.defaults ?? {};
  const captures = list.captures.map((c) => ({ ...defaults, ...c }));
  const seen = new Set();
  for (const c of captures) {
    if (!c.id) die(`capture without id in ${file}`);
    if (seen.has(c.id)) die(`duplicate capture id ${c.id}`);
    if (!c.story && !c.url && !(c.steps?.[0]?.goto)) die(`capture ${c.id} has neither story, url nor a goto step`);
    seen.add(c.id);
  }
  return { meta: { ...list, captures: undefined }, captures };
}

async function buildIdentity(baseUrl, fingerprintPaths) {
  const id = {};
  if (args['--build-id']) id.buildId = args['--build-id'];
  if (args['--build-id-file']) { id.buildIdFile = path.resolve(args['--build-id-file']); id.buildIdFileSha256 = sha256(fs.readFileSync(id.buildIdFile)); }
  const fp = {};
  for (const p of fingerprintPaths) {
    try { const r = await fetch(new URL(p, baseUrl + '/')); fp[p] = r.ok ? sha256(Buffer.from(await r.arrayBuffer())) : `HTTP ${r.status}`; } catch (e) { fp[p] = `error ${e.message}`; }
  }
  id.fingerprint = fp;
  return id;
}

// ───────────────────────────── in-page scripts ─────────────────────────────
const DETERMINISM_CSS = '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important;scroll-behavior:auto!important}';
function determinismInit(css) {
  const add = () => {
    if (document.getElementById('__pixel_sweep_determinism')) return;
    const s = document.createElement('style'); s.id = '__pixel_sweep_determinism'; s.textContent = css;
    (document.head || document.documentElement).appendChild(s);
  };
  if (document.documentElement) add();
  document.addEventListener('readystatechange', add); document.addEventListener('DOMContentLoaded', add);
}

const ERROR_OVERLAYS = [
  ['vite-error-overlay', 'Vite error overlay'],
  ['nextjs-portal', 'Next.js error overlay'],
  ['[data-nextjs-dialog]', 'Next.js error dialog'],
  ['body.sb-show-errordisplay', 'Storybook error display (story threw or failed to load)'],
  ['body.sb-show-nopreview', 'Storybook "no preview"'],
  ['body.sb-show-preparing-story', 'Storybook still preparing the story'],
  ['body.sb-show-preparing-docs', 'Storybook still preparing docs'],
];
const DEFAULT_BUSY = ['[aria-busy="true"]', '[role="progressbar"]'];

/** Reads everything the generic assertions need, in one evaluate. */
function readPage({ expect: ex = {}, record = [], overlays, busy, story }) {
  const visible = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) !== 0; };
  const pick = (k) => (k === 'html' ? document.documentElement : k === 'body' ? document.body : document.querySelector(k));
  const attrs = (el) => (el ? Object.fromEntries(Array.from(el.attributes).filter((a) => a.name !== 'style' || true).map((a) => [a.name, a.value])) : null);
  const out = { url: location.pathname + location.search, overlays: [], busy: [], attributes: {}, classes: {}, recorded: {}, text: {}, selector: null };
  for (const [sel, why] of overlays) { const el = document.querySelector(sel); if (el && (sel.startsWith('body.') || visible(el) || el.shadowRoot)) out.overlays.push(why); }
  for (const sel of busy) for (const el of document.querySelectorAll(sel)) if (visible(el)) { out.busy.push(sel); break; }
  for (const [k, want] of Object.entries(ex.attributes ?? {})) { const el = pick(k); out.attributes[k] = el ? Object.fromEntries(Object.keys(want).map((a) => [a, el.getAttribute(a)])) : null; }
  for (const [k, want] of Object.entries(ex.classes ?? {})) { const el = pick(k); out.classes[k] = el ? Object.fromEntries(Object.keys(want).map((c) => [c, el.classList.contains(c)])) : null; }
  for (const k of record) { const el = pick(k); out.recorded[k] = attrs(el); }
  for (const t of ex.text ?? []) out.text[t] = Array.from(document.querySelectorAll('body *')).some((el) => el.childElementCount === 0 && el.textContent.includes(t) && visible(el));
  if (ex.selector) out.selector = !!document.querySelector(ex.selector);
  if (story) {
    const r = window.__STORYBOOK_PREVIEW__?.currentRender;
    out.storybook = { id: r?.id ?? null, phase: r?.phase ?? null, viewMode: r?.viewMode ?? null };
  }
  out.fonts = Array.from(document.fonts).filter((f) => f.status === 'loaded').map((f) => `${f.family}|${f.weight}|${f.style}`).sort();
  return out;
}

// ───────────────────────────── one capture ─────────────────────────────
async function captureOne(browser, c, ctx) {
  const { baseUrl, probe, state, probeOptions, pngDir, opts } = ctx;
  const t0 = Date.now(); const problems = []; const rec = { id: c.id, story: c.story ?? null, url: null, setup: c.setup ?? null, valid: false };
  const viewport = c.viewport ?? opts.viewport;
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, reducedMotion: 'reduce', colorScheme: c.colorScheme ?? 'light', locale: 'en-US', timezoneId: 'UTC' });
  const base = new URL(baseUrl);
  const reqs = { inflight: new Map(), finished: [], failed: [], external: new Set(), fonts: new Map() };
  const ignored = (u) => (c.ignoreRequests ?? []).some((s) => u.includes(s));
  try {
    await context.addInitScript(determinismInit, DETERMINISM_CSS);
    if (opts.blockExternal) await context.route((u) => !['127.0.0.1', 'localhost', base.hostname].includes(u.hostname) && /^https?:$/.test(u.protocol), (r) => r.abort());
    if (probe.context) await probe.context({ context, capture: c, state, options: probeOptions });
    const page = await context.newPage();
    const pageErrors = [];
    page.on('pageerror', (e) => pageErrors.push(String(e.message).split('\n')[0]));
    page.on('request', (r) => {
      const u = r.url(); if (/^(data|blob):/.test(u)) return;
      try { const h = new URL(u); if (h.host !== base.host) reqs.external.add(`${h.protocol}//${h.host}`); } catch { /* ignore */ }
      if (!ignored(u)) reqs.inflight.set(r, u);
    });
    page.on('requestfinished', async (r) => {
      reqs.inflight.delete(r); const u = r.url();
      try { const resp = await r.response(); reqs.finished.push({ url: u, status: resp?.status() ?? 0 });
        if (r.resourceType() === 'font' && resp) reqs.fonts.set(u, sha256(await resp.body())); } catch { /* page closed */ }
    });
    page.on('requestfailed', (r) => { reqs.inflight.delete(r); const u = r.url(); if (!/^(data|blob):/.test(u)) reqs.failed.push(`${r.failure()?.errorText ?? 'failed'} ${u.replace(baseUrl, '')}`); });
    await page.clock.setFixedTime(new Date(opts.fixedTime));
    if (probe.page) await probe.page({ page, capture: c, state, options: probeOptions });

    const target = c.story
      ? `${baseUrl}/iframe.html?id=${encodeURIComponent(c.story)}&viewMode=story${c.globals ? `&globals=${c.globals}` : ''}${c.args ? `&args=${c.args}` : ''}`
      : c.url ? new URL(c.url, baseUrl + '/').href : null;
    rec.url = target;
    const steps = [...(c.steps ?? [])];
    if (target && !(steps[0]?.goto)) steps.unshift({ goto: target });
    for (const s of steps) await runStep(page, s, c, ctx);

    // readiness: Storybook render finished, no request in flight for 300 ms, fonts ready, no overlay
    const deadline = Date.now() + opts.timeout; let quietSince = 0; let page_ = null;
    while (true) {
      page_ = await page.evaluate(readPage, { expect: {}, record: [], overlays: ERROR_OVERLAYS, busy: [], story: c.story });
      const sbDone = !c.story || ['finished', 'completed', 'errored', 'aborted'].includes(page_.storybook?.phase) || page_.overlays.length > 0;
      const netQuiet = reqs.inflight.size === 0;
      if (sbDone && netQuiet) { if (!quietSince) quietSince = Date.now(); if (Date.now() - quietSince >= 300) break; } else quietSince = 0;
      if (Date.now() > deadline) {
        problems.push(`not ready after ${opts.timeout} ms (storybook phase ${page_.storybook?.phase ?? 'n/a'}, ${reqs.inflight.size} requests in flight: ${[...reqs.inflight.values()].slice(0, 3).join(', ')})`);
        break;
      }
      await page.waitForTimeout(50);
    }
    await page.evaluate(() => document.fonts.ready.then(() => true));
    // a late font or lazy chunk may have been requested by fonts.ready / layout: wait for the network again
    const d2 = Date.now() + 5000; while (reqs.inflight.size && Date.now() < d2) await page.waitForTimeout(50);

    let probeResult = { problems: [], identity: {} };
    if (probe.assert) probeResult = (await probe.assert({ page, capture: c, state, options: probeOptions })) ?? probeResult;
    problems.push(...(probeResult.problems ?? []));

    await page.evaluate(determinismInit, DETERMINISM_CSS);
    // two real animation frames (the clock only fixes Date so far), then pause every timer and rAF for the shot
    await page.evaluate(() => new Promise((r) => { let n = 0; const tick = () => (++n >= 2 ? r(true) : requestAnimationFrame(tick)); requestAnimationFrame(tick); setTimeout(() => r(false), 1000); }));
    await page.clock.pauseAt(new Date(new Date(opts.fixedTime).getTime() + 1000));
    const ex = { ...(c.expect ?? {}) };
    if (c.story && ex.story === undefined) ex.story = c.story;
    const read = await page.evaluate(readPage, { expect: ex, record: c.record ?? [], overlays: ERROR_OVERLAYS, busy: c.allowBusy ? [] : [...DEFAULT_BUSY, ...(c.busySelectors ?? [])], story: c.story });
    // generic assertions
    for (const o of read.overlays) problems.push(`failure indicator: ${o}`);
    for (const b of read.busy) problems.push(`busy indicator visible: ${b} (set allowBusy when that state is the subject)`);
    if (c.story) {
      if (read.storybook?.id !== ex.story) problems.push(`story identity: rendered ${read.storybook?.id ?? 'nothing'}, asked ${ex.story}`);
      if (['errored', 'aborted'].includes(read.storybook?.phase)) problems.push(`story render ${read.storybook.phase}`);
    } else {
      const want = ex.url ?? (c.url ? new URL(c.url, baseUrl + '/').pathname + new URL(c.url, baseUrl + '/').search : null);
      if (want && read.url !== want) problems.push(`url identity: at ${read.url}, expected ${want}`);
    }
    for (const [k, want] of Object.entries(ex.attributes ?? {})) {
      const got = read.attributes[k]; if (!got) { problems.push(`theme identity: ${k} not found`); continue; }
      for (const [a, v] of Object.entries(want)) {
        const g = got[a]; const ok = v === null ? g === null : v === true ? g !== null : g === v;
        if (!ok) problems.push(`theme identity: ${k}[${a}] is ${g === null ? 'absent' : JSON.stringify(g)}, expected ${v === null ? 'absent' : v === true ? 'present' : JSON.stringify(v)}`);
      }
    }
    for (const [k, want] of Object.entries(ex.classes ?? {})) {
      const got = read.classes[k]; if (!got) { problems.push(`theme identity: ${k} not found`); continue; }
      for (const [cl, v] of Object.entries(want)) if (got[cl] !== v) problems.push(`theme identity: ${k}.${cl} is ${got[cl] ? 'set' : 'unset'}, expected ${v ? 'set' : 'unset'}`);
    }
    for (const [t, ok] of Object.entries(read.text)) if (!ok) problems.push(`expected text not visible: ${t}`);
    if (ex.selector && !read.selector) problems.push(`expected selector missing: ${ex.selector}`);
    for (const r of c.requests ?? []) { const hit = reqs.finished.find((f) => f.url.includes(r)); if (!hit) problems.push(`known request not completed: ${r}`); }

    // the shot
    const shotOpts = { animations: 'disabled', caret: 'hide', scale: 'css', timeout: opts.timeout };
    if (c.mask?.length) shotOpts.mask = c.mask.map((m) => page.locator(m));
    let png;
    if (c.region) png = await page.locator(c.region).first().screenshot(shotOpts);
    else png = await page.screenshot({ ...shotOpts, fullPage: c.fullPage ?? true });
    // identity again after the shot: a re-render or late navigation voids it
    const after = await page.evaluate(readPage, { expect: {}, record: [], overlays: ERROR_OVERLAYS, busy: [], story: c.story });
    if (c.story && after.storybook?.id !== read.storybook?.id) problems.push('story changed during the shot');
    if (!c.story && after.url !== read.url) problems.push('url changed during the shot');

    const img = decodePng(png);
    rec.sha256 = sha256(png); rec.width = img.width; rec.height = img.height; rec.bytes = png.length;
    rec.file = `png/${fileSafe(c.id)}.png`; fs.writeFileSync(path.join(pngDir, `${fileSafe(c.id)}.png`), png);
    rec.identity = { probe: probeResult.identity ?? {}, recorded: read.recorded, storybook: read.storybook ?? null, fonts: read.fonts };
    rec.requests = { failed: [...new Set(reqs.failed)].sort(), external: [...reqs.external].sort(), fontSha256: [...new Set(reqs.fonts.values())].sort() };
    rec.pageErrors = pageErrors.length; rec.pageErrorSample = pageErrors.slice(0, 3);
  } catch (e) {
    problems.push(`capture threw: ${String(e.message).split('\n')[0]}`);
  } finally {
    await context.close().catch(() => {});
  }
  rec.problems = problems; rec.valid = problems.length === 0; rec.ms = Date.now() - t0;
  return rec;
}

async function runStep(page, s, c, ctx) {
  const to = { timeout: ctx.opts.timeout };
  if (s.goto) { await page.goto(new URL(s.goto, ctx.baseUrl + '/').href, { waitUntil: 'load', ...to }); return; }
  if (s.click) { await page.locator(s.click).first().click(to); return; }
  if (s.hover) { await page.locator(s.hover).first().hover(to); return; }
  if (s.fill) { await page.locator(s.fill).first().fill(s.value ?? '', to); return; }
  if (s.press) { if (s.selector) await page.locator(s.selector).first().press(s.press, to); else await page.keyboard.press(s.press); return; }
  if (s.waitFor) { await page.locator(s.waitFor).first().waitFor({ state: 'visible', ...to }); return; }
  if (s.waitForUrl) { await page.waitForURL((u) => u.href.includes(s.waitForUrl), to); return; }
  if (s.wait) { await page.waitForTimeout(s.wait); return; }
  if (s.evaluate) { await page.evaluate(s.evaluate); return; }
  if (s.clientNavigate) {
    const url = s.clientNavigate;
    const how = await page.evaluate((u) => {
      const a = document.querySelector(`a[href="${CSS.escape(u)}"]`); if (a) { a.click(); return 'link'; }
      if (window.next?.router?.push) { window.next.router.push(u); return 'next.router'; }
      history.pushState({}, '', u); dispatchEvent(new PopStateEvent('popstate')); return 'history';
    }, url);
    await page.waitForURL((u) => u.pathname + u.search === new URL(url, ctx.baseUrl + '/').pathname + new URL(url, ctx.baseUrl + '/').search, to);
    c.__navigatedVia = how; return;
  }
  if (s.probe) {
    const fn = ctx.probe.steps?.[s.probe]; if (!fn) throw new Error(`probe has no step "${s.probe}"`);
    await fn({ page, capture: c, step: s, state: ctx.state, options: ctx.probeOptions }); return;
  }
  throw new Error(`unknown step ${JSON.stringify(s)}`);
}

// ───────────────────────────── modes ─────────────────────────────
async function loadProbe() {
  const probeOptions = args['--probe-options'] ? readJson(args['--probe-options']) : {};
  for (const kv of args['--probe-opt'] ?? []) { const i = kv.indexOf('='); if (i < 0) die(`--probe-opt needs key=value: ${kv}`); probeOptions[kv.slice(0, i)] = kv.slice(i + 1); }
  if (!args['--probe']) return { probe: {}, probeOptions, probePath: null };
  const probePath = path.resolve(args['--probe']);
  const mod = await import(pathToFileURL(probePath).href);
  const probe = { ...mod, ...(mod.default ?? {}) };
  return { probe, probeOptions, probePath };
}

async function capture() {
  if (!args['--list'] || !args['--out']) die('capture needs --list and --out (see --help)');
  if (!!args['--static-dir'] === !!args['--base-url']) die('give exactly one of --static-dir and --base-url');
  const { captures: all, meta: listMeta } = loadList(args['--list']);
  let captures = all;
  if (args['--filter']) { const re = new RegExp(args['--filter']); captures = captures.filter((c) => re.test(c.id)); }
  if (args['--limit']) captures = captures.slice(0, Number(args['--limit']));
  const passes = Number(args['--passes'] ?? 1); if (![1, 2].includes(passes)) die('--passes is 1 or 2');
  const [vw, vh] = (args['--viewport'] ?? '1280x800').split('x').map(Number);
  const opts = { viewport: { width: vw, height: vh }, fixedTime: args['--fixed-time'] ?? '2026-01-15T12:00:00.000Z', timeout: Number(args['--timeout'] ?? 30000), workers: Math.max(1, Number(args['--workers'] ?? 1)), blockExternal: !!args['--block-external'] };
  const out = path.resolve(args['--out']);
  const pw = loadPlaywright();
  const { probe, probeOptions, probePath } = await loadProbe();
  let server = null, baseUrl = args['--base-url']?.replace(/\/$/, '');
  if (args['--static-dir']) { server = await serveStatic(args['--static-dir'], Number(args['--port'] ?? 0)); baseUrl = server.url; }
  const fpPaths = args['--fingerprint-path'] ?? (captures.some((c) => c.story) ? ['/index.json', '/iframe.html'] : []);
  const browser = await pw.mod.chromium.launch({ headless: true, args: ['--font-render-hinting=none', '--disable-lcd-text', '--force-color-profile=srgb'] });
  const state = probe.setup ? await probe.setup({ options: probeOptions, outDir: out, log }) : undefined;
  let failed = false;
  const passDirs = [];
  try {
    for (let p = 1; p <= passes; p++) {
      const passDir = path.join(out, `pass-${p}`); const pngDir = path.join(passDir, 'png');
      fs.rmSync(passDir, { recursive: true, force: true }); fs.mkdirSync(pngDir, { recursive: true });
      const before = await buildIdentity(baseUrl, fpPaths);
      const started = new Date().toISOString(); const t0 = Date.now();
      const results = new Array(captures.length); let next = 0, done = 0;
      const ctx = { baseUrl, probe, state, probeOptions, pngDir, opts };
      await Promise.all(Array.from({ length: Math.min(opts.workers, captures.length) }, async () => {
        while (next < captures.length) {
          const i = next++; results[i] = await captureOne(browser, captures[i], ctx); done++;
          if (!results[i].valid) log(`pass ${p}: INVALID ${captures[i].id}: ${results[i].problems.join(' | ')}`);
          if (done % 25 === 0 || done === captures.length) log(`pass ${p}: ${done}/${captures.length} (${((Date.now() - t0) / done).toFixed(0)} ms per capture wall)`);
        }
      }));
      const after = await buildIdentity(baseUrl, fpPaths);
      const identityStable = stableJson(before) === stableJson(after);
      const invalid = results.filter((r) => !r.valid);
      const passMeta = {
        tool: 'pixel-sweep', version: 1, mode: 'capture', pass: p, list: path.resolve(args['--list']), listMeta,
        started, finished: new Date().toISOString(), wallMs: Date.now() - t0,
        msPerCapture: +((Date.now() - t0) / Math.max(1, captures.length)).toFixed(1),
        cwd: process.cwd(), playwright: { package: pw.name, version: pw.version, resolved: pw.resolved }, browser: { name: 'chromium', version: browser.version() },
        baseUrl: args['--base-url'] ?? null, staticDir: args['--static-dir'] ? path.resolve(args['--static-dir']) : null,
        probe: probePath, probeOptions, viewport: opts.viewport, fixedTime: opts.fixedTime, workers: opts.workers, blockExternal: opts.blockExternal,
        buildIdentity: before, buildIdentityAfter: after, identityStable,
        counts: { captures: results.length, valid: results.length - invalid.length, invalid: invalid.length, bytes: results.reduce((s, r) => s + (r.bytes ?? 0), 0) },
        captures: results,
      };
      writeJson(path.join(passDir, 'pass.json'), passMeta);
      printPassTable(passMeta);
      if (!identityStable) { log(`pass ${p}: BUILD IDENTITY CHANGED during the pass: the pass is void`); failed = true; }
      if (invalid.length) failed = true;
      passDirs.push(passDir);
    }
  } finally {
    if (probe.teardown) await probe.teardown({ state }).catch((e) => log('probe teardown failed:', e.message));
    await browser.close(); server?.srv.close();
  }
  if (passes === 2) { const r = exclusionsFrom(passDirs[0], passDirs[1], path.join(out, 'exclusions.json'), Number(args['--tile'] ?? 16)); if (!r.ok) failed = true; }
  if (args['--against']) {
    const r = compareSides(args['--against'], passDirs[0], path.join(out, 'compare'), args['--exclusions'] ? readJson(args['--exclusions']) : null, args['--exclusions'] ?? null);
    if (!r.ok) failed = true;
  }
  process.exit(failed ? 1 : 0);
}

function printPassTable(m) {
  console.log(`\npass ${m.pass}: ${m.counts.captures} captures, ${m.counts.valid} valid, ${m.counts.invalid} invalid, ${m.msPerCapture} ms/capture (wall, ${m.workers} worker(s)), ${(m.counts.bytes / 1e6).toFixed(1)} MB PNG`);
  console.log(`  playwright ${m.playwright.version} (${m.playwright.package}), chromium ${m.browser.version}, identity stable: ${m.identityStable}`);
  const inv = m.captures.filter((r) => !r.valid);
  if (inv.length) { console.log(`  ${pad('invalid capture', 60)} problem`); for (const r of inv.slice(0, 40)) console.log(`  ${pad(r.id, 60)} ${r.problems[0]}`); if (inv.length > 40) console.log(`  … ${inv.length - 40} more in pass.json`); }
}

function loadPass(dir) {
  const f = path.join(dir, 'pass.json'); if (!fs.existsSync(f)) die(`no pass.json in ${dir}`);
  const m = readJson(f); m.dir = path.resolve(dir); m.byId = new Map(m.captures.map((c) => [c.id, c])); return m;
}
const sameBuild = (a, b) => stableJson(a.buildIdentity) === stableJson(b.buildIdentity);

function exclusionsFrom(dirA, dirB, outFile, tile = 16) {
  const a = loadPass(dirA), b = loadPass(dirB); const problems = [];
  if (!sameBuild(a, b)) problems.push('the two passes have different build identities (exclusions come from two passes of the same side)');
  if (!a.identityStable || !b.identityStable) problems.push('a pass is void: its build identity changed during the run');
  if (a.browser.version !== b.browser.version) problems.push(`browser differs: ${a.browser.version} vs ${b.browser.version}`);
  const ids = [...new Set([...a.byId.keys(), ...b.byId.keys()])].sort();
  const entries = {}; const invalid = []; const missing = []; let identical = 0;
  for (const id of ids) {
    const ca = a.byId.get(id), cb = b.byId.get(id);
    if (!ca || !cb) { missing.push(id); continue; }
    if (!ca.valid || !cb.valid) { invalid.push(id); continue; }
    if (ca.sha256 === cb.sha256) { identical++; continue; }
    const ia = decodePng(fs.readFileSync(path.join(a.dir, ca.file))), ib = decodePng(fs.readFileSync(path.join(b.dir, cb.file)));
    const d = diffImages(ia, ib);
    if (d.sizeDiffers) entries[id] = { story: ca.story, setup: ca.setup, full: true, reason: `size ${ia.width}x${ia.height} vs ${ib.width}x${ib.height}`, pixels: d.differing, rects: [] };
    else if (d.differing === 0) identical++; // same pixels, different encoding
    else entries[id] = { story: ca.story, setup: ca.setup, full: false, reason: 'pixels', pixels: d.differing, rects: maskToRects(d.mask, d.width, d.height, tile) };
  }
  if (missing.length) problems.push(`${missing.length} captures missing from one pass (inventory differs)`);
  if (invalid.length) problems.push(`${invalid.length} captures invalid in a pass (never compared, not excluded)`);
  const out = {
    tool: 'pixel-sweep', version: 1, kind: 'exclusions', createdAt: new Date().toISOString(), tile,
    from: { a: a.dir, b: b.dir, buildIdentity: a.buildIdentity, browser: a.browser.version, playwright: a.playwright.version },
    counts: { compared: ids.length - invalid.length - missing.length, identical, excluded: Object.keys(entries).length, invalid: invalid.length, missing: missing.length },
    problems, invalid, missing, entries,
  };
  writeJson(outFile, out);
  console.log(`\nexclusions: ${out.counts.excluded} of ${out.counts.compared} compared captures differ between the two passes → ${outFile}`);
  for (const [id, e] of Object.entries(entries).sort((p, q) => q[1].pixels - p[1].pixels).slice(0, 20)) console.log(`  ${pad(id, 60)} ${pad(e.pixels, 9)} ${e.full ? e.reason : `${e.rects.length} rect(s)`}`);
  for (const p of problems) console.log(`  PROBLEM: ${p}`);
  return { ok: problems.length === 0, out };
}

function compareSides(controlDir, candidateDir, outDir, exclusions, exclusionsPath) {
  const a = loadPass(controlDir), b = loadPass(candidateDir); outDir = path.resolve(outDir);
  fs.rmSync(outDir, { recursive: true, force: true }); fs.mkdirSync(path.join(outDir, 'diff'), { recursive: true });
  const runProblems = [];
  if (a.browser.version !== b.browser.version) runProblems.push(`browser build differs: control ${a.browser.version}, candidate ${b.browser.version}`);
  if (a.playwright.version !== b.playwright.version) runProblems.push(`Playwright differs: control ${a.playwright.version}, candidate ${b.playwright.version}`);
  if (!a.identityStable) runProblems.push('control pass is void: its build identity changed during the run');
  if (!b.identityStable) runProblems.push('candidate pass is void: its build identity changed during the run');
  if (stableJson(a.viewport) !== stableJson(b.viewport) || a.fixedTime !== b.fixedTime) runProblems.push('viewport or fixed time differs between the sides');
  const ex = exclusions?.entries ?? {};
  const ids = [...new Set([...a.byId.keys(), ...b.byId.keys()])].sort();
  const rows = [];
  for (const id of ids) {
    const ca = a.byId.get(id), cb = b.byId.get(id); const row = { id, story: (ca ?? cb).story, setup: (ca ?? cb).setup, status: '', pixels: 0, excludedPixels: 0, notes: [] };
    rows.push(row);
    if (!ca) { row.status = 'missing-in-control'; continue; }
    if (!cb) { row.status = 'missing-in-candidate'; continue; }
    if (!ca.valid || !cb.valid) { row.status = !ca.valid ? 'invalid-control' : 'invalid-candidate'; row.notes = [...(ca.valid ? [] : ca.problems.map((p) => `control: ${p}`)), ...(cb.valid ? [] : cb.problems.map((p) => `candidate: ${p}`))]; continue; }
    if (stableJson(ca.identity) !== stableJson(cb.identity)) row.notes.push('identity differs: ' + identityDelta(ca.identity, cb.identity));
    if (stableJson(ca.requests) !== stableJson(cb.requests)) row.notes.push('requests differ: ' + identityDelta(ca.requests, cb.requests));
    if (ca.pageErrors !== cb.pageErrors) row.notes.push(`page errors: control ${ca.pageErrors}, candidate ${cb.pageErrors}`);
    if (ca.sha256 === cb.sha256) { row.status = row.notes.length ? 'identity-mismatch' : 'same-bytes'; continue; }
    const ia = decodePng(fs.readFileSync(path.join(a.dir, ca.file))), ib = decodePng(fs.readFileSync(path.join(b.dir, cb.file)));
    const e = ex[id];
    if (e?.full) { row.status = row.notes.length ? 'identity-mismatch' : 'excluded-whole'; row.excludedPixels = ia.width * ia.height; continue; }
    const d = diffImages(ia, ib, e?.rects ?? []);
    row.pixels = d.differing; row.excludedPixels = d.excluded;
    if (d.sizeDiffers) { row.status = 'size-differs'; row.notes.push(`control ${ia.width}x${ia.height}, candidate ${ib.width}x${ib.height}`); }
    else if (d.differing === 0) row.status = row.notes.length ? 'identity-mismatch' : d.excluded ? 'excluded-only' : 'same-pixels';
    else row.status = 'differs';
    if (row.status === 'differs' || row.status === 'size-differs') {
      row.diff = `diff/${fileSafe(id)}.png`; fs.writeFileSync(path.join(outDir, row.diff), encodePng(threePanel(ia, ib, d.mask)));
      row.share = +(row.pixels / (ia.width * ia.height)).toFixed(6);
    }
  }
  const PASS = new Set(['same-bytes', 'same-pixels', 'excluded-only', 'excluded-whole']);
  const failing = rows.filter((r) => !PASS.has(r.status));
  const counts = {}; for (const r of rows) counts[r.status] = (counts[r.status] ?? 0) + 1;
  const report = {
    tool: 'pixel-sweep', version: 1, kind: 'compare', createdAt: new Date().toISOString(),
    control: { dir: a.dir, buildIdentity: a.buildIdentity, browser: a.browser.version, playwright: a.playwright.version, captures: a.captures.length },
    candidate: { dir: b.dir, buildIdentity: b.buildIdentity, browser: b.browser.version, playwright: b.playwright.version, captures: b.captures.length },
    exclusions: exclusionsPath ? { file: path.resolve(exclusionsPath), count: Object.keys(ex).length } : null,
    ok: failing.length === 0 && runProblems.length === 0, runProblems, counts,
    changedPixelsOutsideExclusions: rows.reduce((s, r) => s + (r.status === 'differs' || r.status === 'size-differs' ? r.pixels : 0), 0),
    rows: rows.sort((p, q) => Number(PASS.has(p.status)) - Number(PASS.has(q.status)) || q.pixels - p.pixels || (p.id < q.id ? -1 : 1)),
  };
  writeJson(path.join(outDir, 'report.json'), report);
  fs.writeFileSync(path.join(outDir, 'report.html'), reportHtml(report, a, b, outDir));
  console.log(`\ncompare: ${rows.length} captures; ${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(', ')}; changed pixels outside exclusions ${report.changedPixelsOutsideExclusions}; ${report.ok ? 'PASS' : 'FAIL'}`);
  for (const r of failing.slice(0, 30)) console.log(`  ${pad(r.status, 20)} ${pad(r.id, 60)} ${r.pixels || ''} ${r.notes[0] ?? ''}`);
  if (failing.length > 30) console.log(`  … ${failing.length - 30} more in report.json`);
  for (const p of runProblems) console.log(`  PROBLEM: ${p}`);
  console.log(`  report: ${path.join(outDir, 'report.html')}`);
  return { ok: report.ok, report };
}

function identityDelta(x, y) {
  const fx = flatten(x), fy = flatten(y); const keys = [...new Set([...Object.keys(fx), ...Object.keys(fy)])].filter((k) => fx[k] !== fy[k]);
  return keys.slice(0, 4).map((k) => `${k}: ${fx[k] ?? '∅'} → ${fy[k] ?? '∅'}`).join('; ') + (keys.length > 4 ? ` (+${keys.length - 4})` : '');
}
function flatten(o, pre = '', acc = {}) {
  if (o === null || typeof o !== 'object') { acc[pre] = JSON.stringify(o); return acc; }
  if (Array.isArray(o)) { acc[pre] = JSON.stringify(o); return acc; }
  for (const [k, v] of Object.entries(o)) flatten(v, pre ? `${pre}.${k}` : k, acc);
  return acc;
}

function reportHtml(r, a, b, outDir) {
  const rel = (p) => path.relative(outDir, p);
  const PASSING = new Set(['same-bytes', 'same-pixels', 'excluded-only', 'excluded-whole']);
  const rowsHtml = r.rows.filter((x) => !PASSING.has(x.status)).map((x) => `
<section class="row ${esc(x.status)}"><h2>${esc(x.id)} <small>${esc(x.status)}${x.pixels ? ` · ${x.pixels.toLocaleString('en')} px${x.share !== undefined ? ` (${(x.share * 100).toFixed(3)} %)` : ''}` : ''}${x.excludedPixels ? ` · ${x.excludedPixels.toLocaleString('en')} px inside exclusions` : ''}</small></h2>
${x.notes.length ? `<ul>${x.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
${x.diff ? `<a href="${esc(x.diff)}"><img loading="lazy" src="${esc(x.diff)}" alt="control | candidate | difference"></a>` : ''}
${!x.diff && a.byId.get(x.id)?.file ? `<p>control: <a href="${esc(rel(path.join(a.dir, a.byId.get(x.id).file)))}">png</a>${b.byId.get(x.id)?.file ? ` · candidate: <a href="${esc(rel(path.join(b.dir, b.byId.get(x.id).file)))}">png</a>` : ''}</p>` : ''}
</section>`).join('\n');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Pixel sweep report</title>
<style>:root{color-scheme:light dark;--bg:#fff;--fg:#111;--mut:#666;--bad:#c00;--line:#ddd}@media (prefers-color-scheme:dark){:root{--bg:#111;--fg:#eee;--mut:#aaa;--bad:#f66;--line:#333}}
body{background:var(--bg);color:var(--fg);font:14px/1.45 system-ui,sans-serif;margin:0;padding:16px}h1{font-size:20px}h2{font-size:15px;margin:0 0 6px;word-break:break-all}small{color:var(--mut);font-weight:normal}
.row{border-top:1px solid var(--line);padding:12px 0}.row img{max-width:100%;border:1px solid var(--line)}li{color:var(--bad)}code{font-size:12px}table{border-collapse:collapse}td{padding:2px 10px 2px 0}</style></head><body>
<h1>Pixel sweep: ${r.ok ? 'PASS' : 'FAIL'}</h1>
<table><tr><td>control</td><td><code>${esc(r.control.dir)}</code></td></tr><tr><td>candidate</td><td><code>${esc(r.candidate.dir)}</code></td></tr>
<tr><td>exclusions</td><td>${r.exclusions ? `<code>${esc(r.exclusions.file)}</code> (${r.exclusions.count})` : 'none'}</td></tr>
<tr><td>counts</td><td>${Object.entries(r.counts).map(([k, v]) => `${esc(k)} ${v}`).join(' · ')}</td></tr>
<tr><td>changed pixels outside exclusions</td><td>${r.changedPixelsOutsideExclusions.toLocaleString('en')}</td></tr></table>
${r.runProblems.length ? `<ul>${r.runProblems.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
<p>Failures first, then by changed pixels (largest first). Panels: control | candidate | differing pixels in red.</p>
${rowsHtml || '<p>No differences.</p>'}
</body></html>\n`;
}

// ───────────────────────────── main ─────────────────────────────
const isMain = import.meta.url === pathToFileURL(process.argv[1] ?? '').href;
if (isMain) {
  if (mode === 'capture') await capture();
  else if (mode === 'exclusions') {
    if (!args['--a'] || !args['--b'] || !args['--out']) die('exclusions needs --a, --b and --out');
    process.exit(exclusionsFrom(args['--a'], args['--b'], args['--out'], Number(args['--tile'] ?? 16)).ok ? 0 : 1);
  } else if (mode === 'compare') {
    if (!args['--control'] || !args['--candidate'] || !args['--out']) die('compare needs --control, --candidate and --out');
    const ex = args['--exclusions'] ? readJson(args['--exclusions']) : null;
    process.exit(compareSides(args['--control'], args['--candidate'], args['--out'], ex, args['--exclusions'] ?? null).ok ? 0 : 1);
  }
}
