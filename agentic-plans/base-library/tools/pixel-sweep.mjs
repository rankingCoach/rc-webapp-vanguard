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
        [--workers 1] [--remeasure] [--viewport 1280x800] [--fixed-time 2026-01-15T12:00:00.000Z] [--timeout 30000]
        [--capture-timeout <ms, default 3 x --timeout: a capture that has not finished is invalid, "capture hung">]
        [--browser-arg <chromium flag>]... (Vanguard: --disable-gpu)  [--remeasure-max <n, default max(50, 5 % of captures)>]
        [--filter <regex on capture id>] [--limit <n>] [--block-external]
        [--against <control pass dir> [--exclusions <frozen.json>] [--invalid-control <frozen.json>]
           [--control-static-dir <dir> | --control-base-url <url>] [--control-probe-opt key=value]...]
  node pixel-sweep.mjs exclusions --a <pass dir> --b <pass dir> --out <exclusions.json> [--invalid-out <file>] [--tile 16]
  node pixel-sweep.mjs compare --control <pass dir> --candidate <pass dir> --out <dir> [--exclusions <frozen.json>]
        [--invalid-control <frozen.json>] [--control-overlay <pass dir>]
  node pixel-sweep.mjs merge --out <pass dir> [--list <captures.json>] <part pass dir>...
  node pixel-sweep.mjs selftest [--out <dir>]   regression cases on synthetic passes (no browser); exit 1 on a failure
  node pixel-sweep.mjs remeasure --a <pass dir> --b <pass dir> --out <dir> --list <captures.json> (--static-dir | --base-url)
        [--probe ...] [--build-id-file ...]   the --remeasure rule for two existing passes, in a run of its own

capture     Captures every entry of the list, once per pass, into <out>/pass-<n>/ (PNG per valid capture, pass.json).
            With --passes 2 it then computes <out>/exclusions.json and <out>/invalid-control.json from pass-1
            against pass-2 (same side). With --against it then compares pass-1 against that control pass (into
            <out>/compare/). Exit 1 when any capture is invalid (and not frozen), the build identity changed during
            the run, or a comparison fails.
--remeasure The screen rule for --workers > 1 (parallel captures are load-sensitive): every capture the parallel
            screen flags (differs between the two passes, or from the control with --against; or invalid) is
            captured again with 1 worker ON BOTH SIDES, and only what still differs counts (an exclusion for the
            control pair, a failure for a candidate). With --against the control side is captured again from
            --control-static-dir/--control-base-url (its build identity must equal the control pass's); probe
            options for that side are --probe-opt overridden by --control-probe-opt. Nothing flagged is dropped:
            pass.json keeps the screen record of every re-measured capture (rec.screen) and the report lists
            screen result and re-measurement side by side ("load-sensitive" = flagged by the screen, equal at 1
            worker). With 1 worker the screen is the measurement and --remeasure does nothing.
exclusions  Exclusion list from two passes of the SAME side (the control): capture id, story id, differing region
            (tiles of --tile px merged into rectangles) and pixel count. Captures invalid in BOTH passes with the
            same reason class (story-error, not-ready, busy, renders-nothing) are frozen into --invalid-out
            (default: invalid-control.json beside --out). Exit 1 when a capture is invalid in one pass only, with
            different classes, or for a tool reason (setup, identity, capture threw: fix the tool, never freeze);
            when the inventories differ; or when the two passes have different build identities.
compare     Control against candidate. Inventory must be identical; invalid captures are never compared: they fail,
            except ids of --invalid-control, which must be invalid on the candidate with the same reason class
            (a frozen id that became valid, or changed class, fails too: refreeze from a new control); identical
            PNG bytes pass; otherwise differing pixels are counted at threshold 0 (any channel differs, no
            anti-aliasing allowance) outside the frozen exclusions. Writes report.json, report.html (differences
            sorted by size) and a three-panel PNG per difference. Exit 1 on any failure. This is the gate's --check.
            --control-overlay: records of that pass dir replace the control's (the 1-worker re-measurement).
merge       Joins pass dirs of parts of one sweep (split to keep each locked run short) into one pass dir: same
            build identity, browser, Playwright, viewport, clock and probe required; no id twice; with --list the
            union must be exactly the list's inventory. PNGs are hard-linked.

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
  requests    [ URL substring (must complete with 2xx) | { "url": substring, "status": n } ]   ignoreRequests [ substrings never waited for ]
  tags        [ free strings, recorded; probes may read them ]   probe { free object for the probe }

Probe module (--probe): default export (or named exports) with any of
  setup({ options, outDir, log })                      once per run; its return value is "state" below
  classifyFailedRequest({ url, method, headers, failure, resourceType, isNavigationRequest })
                                                       a failure it can prove harmless → a label (recorded, not compared)
  context({ context, capture, state, options })        per capture, on a fresh BrowserContext (seed, routes, init)
  page({ page, capture, state, options })               per capture, before the first navigation
  steps: { <name>({ page, capture, step, state }) }     custom steps ({ "probe": "<name>" })
  assert({ page, capture, state, options })             after readiness: return { problems: [], identity: {} }
  teardown({ state })                                   once per run
A problem makes the capture invalid. identity is recorded and must be equal on both sides.

Outputs: <out>/pass-<n>/pass.json (meta: build identity, fingerprint before/after, Playwright and browser version,
viewport, clock; per capture: valid, problems, identity, sha256, size, ms, requests, fonts), <out>/pass-<n>/png/,
<out>/exclusions.json, <out>/compare/report.json + report.html + diff/*.png.
Determinism: reduced motion, animation/transition none, carets hidden, Date starting at --fixed-time and flowing
from before the first navigation, animated GIFs replaced by their first frame, two animation frames, then shots until two
consecutive ones are identical (--settle-tries 20, --settle-interval 100; else invalid "never settles"). --block-external aborts requests to other hosts (live third-party content is not deterministic). Concurrency: --workers (default 1).
`;

// ───────────────────────────── arguments ─────────────────────────────
// Arguments are parsed only when the file runs as the CLI (see isMain at the end), so other scripts can import
// decodePng, encodePng, diffImages, maskToRects, threePanel and reasonClass without side effects.
const MODES = ['capture', 'exclusions', 'compare', 'merge', 'remeasure', 'selftest'];
let mode = 'capture';
let args = {};
function parseArgs(raw) {
  const argv = [...raw];
  if (argv.includes('--help') || argv.includes('-h')) { process.stdout.write(HELP); process.exit(0); }
  mode = MODES.includes(argv[0]) ? argv.shift() : 'capture';
  const multi = new Set(['--probe-opt', '--fingerprint-path', '--control-probe-opt', '--browser-arg']);
  const boolFlags = ['--block-external', '--remeasure'];
  args = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) { if (mode === 'merge') { (args._ ??= []).push(a); continue; } die(`unexpected argument ${a} (see --help)`); }
    if (boolFlags.includes(a)) { args[a] = true; continue; }
    const v = argv[++i];
    if (v === undefined) die(`${a} needs a value`);
    if (multi.has(a)) (args[a] ??= []).push(v); else args[a] = v;
  }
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
/**
 * Reads a capture's PNG and checks it against the sha256 recorded in pass.json. Every comparison reads the bytes it
 * compares: a PNG replaced or truncated after its pass was written must not compare "as recorded".
 */
export class EvidenceMismatch extends Error {}
function readVerified(file, recordedSha) {
  let buf; try { buf = fs.readFileSync(file); } catch (e) { throw new EvidenceMismatch(`missing PNG ${file}: ${e.code ?? e.message}`); }
  const got = sha256(buf);
  if (got !== recordedSha) throw new EvidenceMismatch(`PNG bytes do not match pass.json: ${file} (recorded ${String(recordedSha).slice(0, 12)}…, file ${got.slice(0, 12)}…)`);
  return buf;
}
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
    // a transient fetch failure (a busy server) is not a changed build: up to 3 tries, the last error is recorded
    for (let t = 0; t < 3; t++) {
      try { const r = await fetch(new URL(p, baseUrl + '/')); fp[p] = r.ok ? sha256(Buffer.from(await r.arrayBuffer())) : `HTTP ${r.status}`; if (r.ok) break; } catch (e) { fp[p] = `error ${e.message}`; }
      await new Promise((ok) => setTimeout(ok, 500));
    }
  }
  id.fingerprint = fp;
  return id;
}

// ───────────────────────────── in-page scripts ─────────────────────────────
function flowingDate(origin) {
  const Real = Date; const perf = performance.now.bind(performance); const p0 = perf();
  const now = () => origin + (perf() - p0);
  class FlowingDate extends Real { constructor(...a) { if (a.length === 0) super(now()); else super(...a); } static now() { return now(); } }
  Object.defineProperty(window, 'Date', { value: FlowingDate, writable: true, configurable: true });
}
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
// A progressbar is a loading indicator only when indeterminate (ARIA: no aria-valuenow). A determinate bar (a score,
// a budget) is content: flagging it made every story with a value bar invalid.
const DEFAULT_BUSY = ['[aria-busy="true"]', '[role="progressbar"]:not([aria-valuenow])'];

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
  // distinct faces: two sheets declaring the same face (stock + host theme) made the count of "loaded" duplicates racy
  out.fonts = [...new Set(Array.from(document.fonts).filter((f) => f.status === 'loaded').map((f) => `${f.family}|${f.weight}|${f.style}`))].sort();
  return out;
}

/** Known requests: a URL substring must have completed with 2xx; { url, status } with exactly that status. */
export function checkKnownRequests(requests, finished) {
  const problems = [];
  for (const r of requests) {
    const sub = typeof r === 'string' ? r : r.url; const want = typeof r === 'string' ? null : r.status ?? null;
    const hits = finished.filter((f) => f.url.includes(sub));
    if (!hits.length) problems.push(`known request not completed: ${sub}`);
    else if (!hits.some((f) => (want === null ? f.status >= 200 && f.status < 300 : f.status === want))) problems.push(`known request ${sub} answered ${[...new Set(hits.map((f) => f.status))].join(',')}, expected ${want ?? '2xx'}`);
  }
  return problems;
}
/** The probe's label for a failed request, or null (no hook, a falsy answer, or a hook that throws). */
export function classifyFailure(probe, info) {
  if (!probe?.classifyFailedRequest) return null;
  try { return probe.classifyFailedRequest(info()) || null; } catch { return null; }
}

// ───────────────────────────── one capture ─────────────────────────────
/**
 * Hard limit per capture. A page.evaluate has no timeout of its own: a story whose main thread or promise never settles
 * kept one worker (and the heavy lock) waiting forever. After --capture-timeout ms (default 3 × --timeout) the capture is
 * invalid ("capture hung", class tool: fixed, never frozen), its context is closed (itself bounded) and the run goes on.
 */
async function captureOne(browser, c, ctx) {
  const guard = { dead: false, context: null }; const t0 = Date.now(); const limit = ctx.opts.captureTimeout;
  let timer;
  const hung = new Promise((resolve) => { timer = setTimeout(() => resolve('hung'), limit); });
  const work = captureInner(browser, c, ctx, guard).catch((e) => ({ id: c.id, story: c.story ?? null, setup: c.setup ?? null, valid: false, problems: [`capture threw: ${String(e?.message ?? e).split('\n')[0]}`] }));
  const r = await Promise.race([work, hung]); clearTimeout(timer);
  if (r !== 'hung') return r;
  guard.dead = true;
  // Who is stuck? A page whose main thread is blocked answers no script at all (a story property in that build: class
  // page-blocked, freezable); a page that answers a trivial script means the tool's own call is stuck (class tool).
  const alive = guard.page ? await Promise.race([guard.page.evaluate('1').then(() => true, () => null), new Promise((ok) => setTimeout(() => ok(false), 3000))]) : null;
  await Promise.race([guard.context?.close().catch(() => {}), new Promise((ok) => setTimeout(ok, 10000))]);
  const why = alive === false ? `page blocked: no result after ${limit} ms and the page's main thread answers no script (3 s)`
    : `capture hung: no result after ${limit} ms while the page still answers scripts (a tool call never returned)`;
  log(`${c.id}: ${why}; context closed`);
  // A browser that no longer opens a context within 10 s is frozen as a whole (a story can freeze headless Chromium):
  // it is replaced so the sweep goes on; captures in flight on the old one fail as tool problems and are re-measured.
  let browserRelaunched = false;
  if (browser.relaunch) {
    const ok = await Promise.race([browser.newContext().then(async (cx) => { await cx.close(); return true; }, () => false), new Promise((r) => setTimeout(() => r(false), 10000))]);
    if (!ok) { log(`browser unresponsive after ${c.id}: relaunching it`); await browser.relaunch(); browserRelaunched = true; }
  }
  return { id: c.id, story: c.story ?? null, url: null, setup: c.setup ?? null, valid: false, problems: [why], ms: Date.now() - t0, ...(browserRelaunched ? { browserRelaunched } : {}) };
}

async function captureInner(browser, c, ctx, guard) {
  const { baseUrl, probe, state, probeOptions, pngDir, opts } = ctx;
  const t0 = Date.now(); const problems = []; const rec = { id: c.id, story: c.story ?? null, url: null, setup: c.setup ?? null, valid: false };
  const viewport = c.viewport ?? opts.viewport;
  const base = new URL(baseUrl);
  const reqs = { inflight: new Map(), finished: [], failed: [], classified: [], external: new Set(), fonts: new Map() };
  const ignored = (u) => (c.ignoreRequests ?? []).some((s) => u.includes(s));
  let context = null;
  try {
    context = await browser.newContext({ viewport, deviceScaleFactor: 1, reducedMotion: 'reduce', colorScheme: c.colorScheme ?? 'light', locale: 'en-US', timezoneId: 'UTC' });
    guard.context = context;
    await context.addInitScript(determinismInit, DETERMINISM_CSS);
    if (opts.blockExternal) await context.route((u) => !['127.0.0.1', 'localhost', base.hostname].includes(u.hostname) && /^https?:$/.test(u.protocol), (r) => r.abort());
    if (probe.context) await probe.context({ context, capture: c, state, options: probeOptions });
    const page = await context.newPage(); guard.page = page;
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
    page.on('requestfailed', (r) => {
      reqs.inflight.delete(r); const u = r.url(); if (ignored(u)) return; if (/^(data|blob):/.test(u)) return;
      const failure = r.failure()?.errorText ?? 'failed';
      // A probe may classify a failure it can prove harmless (Dineful: a Next.js prefetch cancelled by a navigation,
      // GET + net::ERR_ABORTED + `next-router-prefetch: 1` + `_rsc=`). The tool never decides that itself. Classified
      // failures are recorded in rec.requestsClassified (counted per capture, per pass and in the compare report, so a
      // probe that classifies everything shows), never compared; every unclassified failure stays in the identity. A
      // classifier that throws classifies nothing.
      const cls = classifyFailure(probe, () => ({ url: u, method: r.method(), headers: r.headers(), failure, resourceType: r.resourceType(), isNavigationRequest: r.isNavigationRequest() }));
      if (cls) { reqs.classified.push(`${cls} ${failure} ${u.replace(baseUrl, '')}`); return; }
      reqs.failed.push(`${failure} ${u.replace(baseUrl, '')}`);
    });
    // Date starts at --fixed-time and FLOWS with the page's real clock (init script, before any page script). A Date fixed
    // for the whole load (page.clock.setFixedTime, the first version) froze every Date-timed animation at frame 0:
    // ApexCharts drew no bars at all and a story waiting for its chart to settle hung. Rest is proven by the settle loop.
    await context.addInitScript(flowingDate, Date.parse(opts.fixedTime));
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
      // Storybook 10.6: played → completed → afterEach → finished; `completed` is not the end of a render
      const sbDone = !c.story || ['finished', 'errored', 'aborted'].includes(page_.storybook?.phase) || page_.overlays.length > 0;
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
    // animated GIFs run on real time (neither CSS nor the clock stops them): replace each loaded same-origin GIF by its
    // first frame (drawImage of an animated image draws its default image, the first frame), so a loader GIF paints the
    // same on every run. Cross-origin GIFs taint the canvas and are left (counted).
    rec.gifs = await page.evaluate(async () => {
      const out = { frozen: 0, skipped: 0 };
      const imgs = Array.from(document.images).filter((i) => i.complete && i.naturalWidth > 0 && /\.gif([?#]|$)|^data:image\/gif/i.test(i.currentSrc || i.src));
      await Promise.all(imgs.map(async (img) => {
        try {
          const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
          c.getContext('2d').drawImage(img, 0, 0);
          const url = c.toDataURL('image/png');
          img.removeAttribute('srcset'); img.src = url; await img.decode().catch(() => {}); out.frozen++;
        } catch { out.skipped++; }
      }));
      return out;
    });
    // two real animation frames before the assertions read the page
    await page.evaluate(() => new Promise((r) => { let n = 0; const tick = () => (++n >= 2 ? r(true) : requestAnimationFrame(tick)); requestAnimationFrame(tick); setTimeout(() => r(false), 1000); }));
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
    // A known request must have completed with the expected status: an entry is a URL substring (expects 2xx) or
    // { "url": substring, "status": n } for an exact status. A completed 500 no longer satisfies it.
    problems.push(...checkKnownRequests(c.requests ?? [], reqs.finished));

    // the shot
    const shotOpts = { animations: 'disabled', caret: 'hide', scale: 'css', timeout: opts.timeout };
    if (c.mask?.length) shotOpts.mask = c.mask.map((m) => page.locator(m));
    const shoot = () => (c.region ? page.locator(c.region).first().screenshot(shotOpts) : page.screenshot({ ...shotOpts, fullPage: c.fullPage ?? true }));
    // At rest by construction: shots every --settle-interval ms until two consecutive ones are byte-identical (at most
    // --settle-tries); the capture IS that settled shot. A page that never settles is invalid ("never settles", class
    // never-settles: something keeps moving at rest). Readiness plus two frames was not enough: under load the screen
    // caught charts mid-animation. No clock pause: a fullPage shot of a page taller than the viewport resizes the
    // viewport, and with timers/rAF paused the page's own reaction to that resize did not run, so a paused shot differed
    // (deterministically) from the page at rest (actionbar--hidden in 3 setups).
    let prev = await shoot(), before = null, png = null; let tries = 1;
    while (tries < opts.settleTries) {
      await page.waitForTimeout(opts.settleInterval);
      const cur = await shoot(); tries++;
      if (cur.equals(prev)) { png = cur; break; }
      before = prev; prev = cur;
    }
    rec.settle = { tries, settled: !!png };
    if (!png) {
      // What kept changing, so the page's owner can find the cause: the region and pixel count that differ between the
      // last two shots, and a three-panel image of them (shot n-1 | shot n | differing pixels) beside the capture.
      const last = { shots: [tries - 1, tries] };
      try {
        const ia = decodePng(before), ib = decodePng(prev); const d = diffImages(ia, ib);
        if (d.sizeDiffers) Object.assign(last, { sizeDiffers: true, sizes: [`${ia.width}x${ia.height}`, `${ib.width}x${ib.height}`] });
        else {
          let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
          for (let i = 0; i < d.mask.length; i++) if (d.mask[i]) { const x = i % d.width, y = (i / d.width) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
          Object.assign(last, { pixels: d.differing, bbox: [x0, y0, x1 - x0 + 1, y1 - y0 + 1] });
        }
        last.panel = `png/${fileSafe(c.id)}.unsettled.png`;
        if (!guard.dead) fs.writeFileSync(path.join(pngDir, `${fileSafe(c.id)}.unsettled.png`), encodePng(threePanel(ia, ib, d.mask)));
      } catch (e) { last.error = String(e.message); }
      rec.settle.lastChange = last;
      const where = last.bbox ? `; last two shots differ in ${last.pixels} px inside x ${last.bbox[0]}, y ${last.bbox[1]}, ${last.bbox[2]}×${last.bbox[3]}` : last.sizeDiffers ? `; last two shots differ in size (${last.sizes.join(' vs ')})` : '';
      problems.push(`never settles: no two consecutive shots identical in ${tries} shots ${opts.settleInterval} ms apart${where}`);
      png = prev;
    }
    // identity again after the shot: a re-render or late navigation voids it
    const after = await page.evaluate(readPage, { expect: {}, record: [], overlays: ERROR_OVERLAYS, busy: [], story: c.story });
    if (c.story && after.storybook?.id !== read.storybook?.id) problems.push('story changed during the shot');
    if (!c.story && after.url !== read.url) problems.push('url changed during the shot');

    const img = decodePng(png);
    rec.sha256 = sha256(png); rec.width = img.width; rec.height = img.height; rec.bytes = png.length;
    if (guard.dead) throw new Error('abandoned after the capture limit');
    rec.file = `png/${fileSafe(c.id)}.png`; fs.writeFileSync(path.join(pngDir, `${fileSafe(c.id)}.png`), png);
    rec.identity = { probe: probeResult.identity ?? {}, recorded: read.recorded, storybook: read.storybook ?? null, fonts: read.fonts };
    if (probeResult.diagnostics !== undefined) rec.diagnostics = probeResult.diagnostics; // recorded, never compared
    rec.requests = { failed: [...new Set(reqs.failed)].sort(), external: [...reqs.external].sort(), fontSha256: [...new Set(reqs.fonts.values())].sort() };
    rec.requestsClassified = [...reqs.classified].sort(); // recorded, never compared
    rec.pageErrors = pageErrors.length; rec.pageErrorSample = pageErrors.slice(0, 3);
  } catch (e) {
    problems.push(`capture threw: ${String(e.message).split('\n')[0]}`);
  } finally {
    await context?.close().catch(() => {});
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
  const controlProbeOptions = { ...probeOptions };
  for (const kv of args['--control-probe-opt'] ?? []) { const i = kv.indexOf('='); if (i < 0) die(`--control-probe-opt needs key=value: ${kv}`); controlProbeOptions[kv.slice(0, i)] = kv.slice(i + 1); }
  if (!args['--probe']) return { probe: {}, probeOptions, controlProbeOptions, probePath: null };
  const probePath = path.resolve(args['--probe']);
  const mod = await import(pathToFileURL(probePath).href);
  const probe = { ...mod, ...(mod.default ?? {}) };
  return { probe, probeOptions, controlProbeOptions, probePath };
}

/** Captures `captures` with `workers` pages in parallel; PNGs into ctx.pngDir. */
async function runCaptures(browser, captures, ctx, workers, label) {
  const t0 = Date.now(); const results = new Array(captures.length); let next = 0, done = 0;
  await Promise.all(Array.from({ length: Math.min(workers, captures.length) }, async () => {
    while (next < captures.length) {
      if (!browser.isConnected()) throw new Error(`${label}: the browser disconnected; the pass is aborted (no result is written for a dead browser)`);
      const i = next++; results[i] = await captureOne(browser, captures[i], ctx); done++;
      if (!results[i].valid) log(`${label}: INVALID ${captures[i].id}: ${results[i].problems.join(' | ')}`);
      if (done % 25 === 0 || done === captures.length) log(`${label}: ${done}/${captures.length} (${((Date.now() - t0) / done).toFixed(0)} ms per capture wall)`);
    }
  }));
  return { results, wallMs: Date.now() - t0 };
}

/** Two records of the same capture differ (any pixel, size) or either is invalid. Returns null when equal. */
function recordsDiffer(dirA, ra, dirB, rb) {
  if (!ra || !rb) return { reason: 'missing' };
  if (!ra.valid || !rb.valid) return { reason: 'invalid', pixels: 0 };
  const ba = readVerified(path.join(dirA, ra.file), ra.sha256), bb = readVerified(path.join(dirB, rb.file), rb.sha256);
  if (ba.equals(bb)) return null;
  const d = diffImages(decodePng(ba), decodePng(bb));
  if (d.sizeDiffers) return { reason: 'size', pixels: d.differing };
  return d.differing ? { reason: 'pixels', pixels: d.differing } : null;
}

/** Replaces the records of `ids` in a pass with 1-worker re-captures; the screen record is kept as rec.screen. */
async function remeasureInto(browser, passDir, byCapture, ids, ctx, label) {
  const m = readJson(path.join(passDir, 'pass.json'));
  const pngDir = path.join(passDir, 'png-remeasure'); fs.mkdirSync(pngDir, { recursive: true });
  const fp0 = await buildIdentity(ctx.baseUrl, ctx.fpPaths);
  const { results, wallMs } = await runCaptures(browser, ids.map((id) => byCapture.get(id)), { ...ctx, pngDir }, 1, label);
  const fp1 = await buildIdentity(ctx.baseUrl, ctx.fpPaths);
  const stable = stableJson(fp0) === stableJson(fp1) && stableJson(fp0) === stableJson(m.buildIdentity);
  const byId = new Map(results.map((r) => [r.id, r]));
  m.captures = m.captures.map((r) => {
    const n = byId.get(r.id); if (!n) return r;
    // a second re-measurement keeps the original screen record (the N-worker one), not the previous re-measurement
    const { screen: firstScreen, ...prevRec } = r;
    return { ...n, file: n.file ? n.file.replace(/^png\//, 'png-remeasure/') : undefined, remeasured: true, screen: firstScreen ?? prevRec, ...(firstScreen ? { remeasuredBefore: { sha256: prevRec.sha256, valid: prevRec.valid, problems: prevRec.problems } } : {}) };
  });
  const invalid = m.captures.filter((r) => !r.valid).length;
  m.counts = { ...m.counts, valid: m.captures.length - invalid, invalid, bytes: m.captures.reduce((s, r) => s + (r.bytes ?? 0), 0) };
  m.remeasure = { workers: 1, screenWorkers: m.workers, ids, wallMs, identityStable: stable, buildIdentityBefore: fp0, buildIdentityAfter: fp1 };
  if (!stable) { m.identityStable = false; log(`${label}: BUILD IDENTITY CHANGED during the re-measurement: the pass is void`); }
  writeJson(path.join(passDir, 'pass.json'), m);
  return m;
}

async function capture() {
  if (!args['--list'] || !args['--out']) die('capture needs --list and --out (see --help)');
  if (!!args['--static-dir'] === !!args['--base-url']) die('give exactly one of --static-dir and --base-url');
  const { captures: all, meta: listMeta } = loadList(args['--list']);
  let captures = all;
  if (args['--filter']) { const re = new RegExp(args['--filter']); captures = captures.filter((c) => re.test(c.id)); }
  if (args['--limit']) captures = captures.slice(0, Number(args['--limit']));
  // `remeasure` mode: no new passes; the 1-worker re-measurement of two existing passes (--a, --b) of the same side,
  // in its own run (each locked run stays short), then exclusions and invalid-control.json into --out.
  const remeasureOnly = mode === 'remeasure';
  if (remeasureOnly && (!args['--a'] || !args['--b'])) die('remeasure needs --a and --b (two pass dirs of the same side)');
  const passes = remeasureOnly ? 2 : Number(args['--passes'] ?? 1); if (![1, 2].includes(passes)) die('--passes is 1 or 2');
  const [vw, vh] = (args['--viewport'] ?? '1280x800').split('x').map(Number);
  const opts = { viewport: { width: vw, height: vh }, fixedTime: args['--fixed-time'] ?? '2026-01-15T12:00:00.000Z', timeout: Number(args['--timeout'] ?? 30000), captureTimeout: Number(args['--capture-timeout'] ?? 3 * Number(args['--timeout'] ?? 30000)), settleTries: Number(args['--settle-tries'] ?? 20), settleInterval: Number(args['--settle-interval'] ?? 100), workers: Math.max(1, Number(args['--workers'] ?? 1)), blockExternal: !!args['--block-external'] };
  if (remeasureOnly) opts.workers = readJson(path.join(args['--a'], 'pass.json')).workers;
  const remeasure = remeasureOnly || (!!args['--remeasure'] && opts.workers > 1);
  if (remeasure && args['--against'] && !args['--control-static-dir'] && !args['--control-base-url']) die('--remeasure with --against needs --control-static-dir or --control-base-url (the control is captured again with 1 worker)');
  const out = path.resolve(args['--out']);
  const pw = loadPlaywright();
  const { probe, probeOptions, controlProbeOptions, probePath } = await loadProbe();
  let server = null, baseUrl = args['--base-url']?.replace(/\/$/, '');
  if (args['--static-dir']) { server = await serveStatic(args['--static-dir'], Number(args['--port'] ?? 0)); baseUrl = server.url; }
  const fpPaths = args['--fingerprint-path'] ?? (captures.some((c) => c.story) ? ['/index.json', '/iframe.html'] : []);
  // the remeasure mode renders with the passes' own flags (same raster path), whatever the command line says
  const browserArgs = remeasureOnly ? (readJson(path.join(args['--a'], 'pass.json')).browser.args ?? ['--font-render-hinting=none', '--disable-lcd-text', '--force-color-profile=srgb'])
    : ['--font-render-hinting=none', '--disable-lcd-text', '--force-color-profile=srgb', ...(args['--browser-arg'] ?? [])];
  // The browser behind a small wrapper with the same interface, so a browser that stops answering can be replaced
  // (captureOne relaunches it after a hung capture when it no longer opens a context within 10 s).
  const launch = () => pw.mod.chromium.launch({ headless: true, args: browserArgs });
  const browser = {
    b: await launch(), relaunches: 0,
    newContext: (...a) => browser.b.newContext(...a), isConnected: () => browser.b.isConnected(), version: () => browser.b.version(),
    close: () => browser.b.close(),
    async relaunch() { await Promise.race([browser.b.close().catch(() => {}), new Promise((ok) => setTimeout(ok, 10000))]); browser.b = await launch(); browser.relaunches++; },
  };
  const state = probe.setup ? await probe.setup({ options: probeOptions, outDir: out, log }) : undefined;
  const byCapture = new Map(captures.map((c) => [c.id, c]));
  let failed = false; let controlServer = null; let controlState;
  const passDirs = [];
  try {
    if (remeasureOnly) passDirs.push(path.resolve(args['--a']), path.resolve(args['--b']));
    for (let p = 1; p <= (remeasureOnly ? 0 : passes); p++) {
      const passDir = path.join(out, `pass-${p}`); const pngDir = path.join(passDir, 'png');
      fs.rmSync(passDir, { recursive: true, force: true }); fs.mkdirSync(pngDir, { recursive: true });
      const before = await buildIdentity(baseUrl, fpPaths);
      const started = new Date().toISOString();
      const ctx = { baseUrl, probe, state, probeOptions, pngDir, opts };
      const { results, wallMs } = await runCaptures(browser, captures, ctx, opts.workers, `pass ${p}`);
      const after = await buildIdentity(baseUrl, fpPaths);
      const identityStable = stableJson(before) === stableJson(after);
      const invalid = results.filter((r) => !r.valid);
      const passMeta = {
        tool: 'pixel-sweep', version: 1, mode: 'capture', pass: p, list: path.resolve(args['--list']), listMeta,
        started, finished: new Date().toISOString(), wallMs,
        msPerCapture: +(wallMs / Math.max(1, captures.length)).toFixed(1),
        cwd: process.cwd(), playwright: { package: pw.name, version: pw.version, resolved: pw.resolved }, browser: { name: 'chromium', version: browser.version(), args: browserArgs, relaunches: browser.relaunches }, settle: { tries: opts.settleTries, intervalMs: opts.settleInterval },
        baseUrl: args['--base-url'] ?? null, staticDir: args['--static-dir'] ? path.resolve(args['--static-dir']) : null,
        probe: probePath, probeOptions, viewport: opts.viewport, fixedTime: opts.fixedTime, workers: opts.workers, blockExternal: opts.blockExternal,
        buildIdentity: before, buildIdentityAfter: after, identityStable,
        counts: { captures: results.length, valid: results.length - invalid.length, invalid: invalid.length, bytes: results.reduce((s, r) => s + (r.bytes ?? 0), 0), classifiedRequestFailures: results.reduce((s, r) => s + (r.requestsClassified?.length ?? 0), 0), capturesWithClassified: results.filter((r) => r.requestsClassified?.length).length },
        captures: results,
      };
      writeJson(path.join(passDir, 'pass.json'), passMeta);
      printPassTable(passMeta);
      if (!identityStable) { log(`pass ${p}: BUILD IDENTITY CHANGED during the pass: the pass is void`); failed = true; }
      passDirs.push(passDir);
    }
    const ctx = { baseUrl, probe, state, probeOptions, opts, fpPaths };
    if (remeasure && passes === 2) {
      // screen: what the parallel passes flag (differs or invalid); re-measured with 1 worker in both passes
      const [m1, m2] = passDirs.map((d) => readJson(path.join(d, 'pass.json')));
      const b2 = new Map(m2.captures.map((r) => [r.id, r]));
      const flagged = []; const why = {};
      for (const r of m1.captures) { const d = recordsDiffer(passDirs[0], r, passDirs[1], b2.get(r.id)); if (d) { flagged.push(r.id); why[r.id] = d; } }
      log(`screen (${opts.workers} workers): ${flagged.length} of ${m1.captures.length} captures flagged; re-measuring with 1 worker in both passes`);
      // A screen that flags a large share is not load noise but a changed rendering (measured: Chromium's GPU raster fell
      // back to software raster for part of a pass). Re-measuring it would hold the lock for an hour and hide the cause:
      // the run fails instead ("screen void"), nothing is re-measured, the passes stay as they are for inspection.
      const maxFlagged = Number(args['--remeasure-max'] ?? Math.max(50, Math.ceil(0.05 * m1.captures.length)));
      if (flagged.length > maxFlagged) {
        writeJson(path.join(out, 'screen.json'), { kind: 'screen', void: true, screenWorkers: opts.workers, captures: m1.captures.length, flagged: flagged.length, maxFlagged, ids: flagged });
        console.log(`\nscreen VOID: ${flagged.length} of ${m1.captures.length} flagged (more than --remeasure-max ${maxFlagged}); not re-measured. Find the cause (raster path, machine load) and capture the passes again.`);
        throw new Error('screen void');
      }
      for (let p = 0; p < 2; p++) await remeasureInto(browser, passDirs[p], byCapture, flagged, ctx, `re-measure pass ${p + 1}`);
      const screenFile = path.join(out, 'screen.json');
      const [r1, r2] = passDirs.map((d) => readJson(path.join(d, 'pass.json')));
      const rb2 = new Map(r2.captures.map((r) => [r.id, r]));
      const rows = flagged.map((id) => {
        const a = r1.captures.find((r) => r.id === id), b = rb2.get(id);
        const after = recordsDiffer(passDirs[0], a, passDirs[1], b);
        return { id, screen: why[id], remeasured: after ?? { reason: 'equal', pixels: 0 }, loadSensitive: !after };
      });
      writeJson(screenFile, { kind: 'screen', screenWorkers: opts.workers, remeasureWorkers: 1, captures: m1.captures.length, flagged: rows.length, loadSensitive: rows.filter((r) => r.loadSensitive).length, stillDiffering: rows.filter((r) => !r.loadSensitive).length, rows });
      console.log(`\nscreen: ${rows.length} flagged by ${opts.workers} workers; ${rows.filter((r) => r.loadSensitive).length} equal when re-measured with 1 worker (load-sensitive); ${rows.filter((r) => !r.loadSensitive).length} still differ or are invalid → ${screenFile}`);
    }
    for (const d of passDirs) { const m = readJson(path.join(d, 'pass.json')); if (!m.identityStable) failed = true; }
    if (passes === 2) {
      const r = exclusionsFrom(passDirs[0], passDirs[1], path.join(out, 'exclusions.json'), Number(args['--tile'] ?? 16), path.join(out, 'invalid-control.json'));
      if (!r.ok) failed = true;
    } else if (!args['--against']) {
      const m = readJson(path.join(passDirs[0], 'pass.json')); if (m.counts.invalid) failed = true;
    }
    if (args['--against']) {
      const exclusions = args['--exclusions'] ? readJson(args['--exclusions']) : null;
      const invalidControl = args['--invalid-control'] ? readJson(args['--invalid-control']) : null;
      const cmpOpts = { exclusions, exclusionsPath: args['--exclusions'] ?? null, invalidControl, invalidControlPath: args['--invalid-control'] ?? null };
      if (!remeasure) {
        const r = compareSides(args['--against'], passDirs[0], path.join(out, 'compare'), cmpOpts); if (!r.ok) failed = true;
      } else {
        const screen = compareSides(args['--against'], passDirs[0], path.join(out, 'compare-screen'), cmpOpts);
        const flagged = screen.report.rows.filter((r) => !PASSING.has(r.status) && !r.status.startsWith('missing')).map((r) => r.id);
        log(`screen compare (${opts.workers} workers): ${flagged.length} flagged; re-measuring them with 1 worker on the control and the candidate`);
        let overlayDir = null;
        if (flagged.length) {
          let controlUrl = args['--control-base-url']?.replace(/\/$/, '');
          if (args['--control-static-dir']) { controlServer = await serveStatic(args['--control-static-dir']); controlUrl = controlServer.url; }
          controlState = probe.setup ? await probe.setup({ options: controlProbeOptions, outDir: out, log }) : undefined;
          const control = loadPass(args['--against']);
          overlayDir = path.join(out, 'control-remeasure'); fs.rmSync(overlayDir, { recursive: true, force: true });
          const pngDir = path.join(overlayDir, 'png'); fs.mkdirSync(pngDir, { recursive: true });
          const cctx = { baseUrl: controlUrl, probe, state: controlState, probeOptions: controlProbeOptions, pngDir, opts };
          const before = await buildIdentity(controlUrl, fpPaths);
          const { results, wallMs } = await runCaptures(browser, flagged.map((id) => byCapture.get(id)), cctx, 1, 're-measure control');
          const after = await buildIdentity(controlUrl, fpPaths);
          // the control build served now must be the one the control pass was captured from
          const sameControl = stableJson(before) === stableJson(after) && stableJson(before.fingerprint) === stableJson(control.buildIdentity.fingerprint);
          writeJson(path.join(overlayDir, 'pass.json'), { ...Object.fromEntries(Object.entries(control).filter(([k]) => !['captures', 'byId', 'dir'].includes(k))), mode: 'remeasure-control', started: null, wallMs, workers: 1, probeOptions: controlProbeOptions, staticDir: args['--control-static-dir'] ? path.resolve(args['--control-static-dir']) : null, baseUrl: args['--control-base-url'] ?? null, buildIdentityServed: before, buildIdentityAfter: after, identityStable: sameControl, captures: results });
          if (!sameControl) { log('re-measure control: the served control build is not the one of the control pass (fingerprint differs): void'); failed = true; }
          await remeasureInto(browser, passDirs[0], byCapture, flagged, { ...ctx, opts }, 're-measure candidate');
        }
        const final = compareSides(args['--against'], passDirs[0], path.join(out, 'compare'), { ...cmpOpts, controlOverlay: overlayDir, screen: screen.report });
        if (!final.ok) failed = true;
      }
    }
  } finally {
    if (probe.teardown) { await probe.teardown({ state }).catch((e) => log('probe teardown failed:', e.message)); if (controlState !== undefined) await probe.teardown({ state: controlState }).catch(() => {}); }
    await browser.close(); server?.srv.close(); controlServer?.srv.close();
  }
  process.exit(failed ? 1 : 0);
}

function printPassTable(m) {
  console.log(`\npass ${m.pass}: ${m.counts.captures} captures, ${m.counts.valid} valid, ${m.counts.invalid} invalid, ${m.msPerCapture} ms/capture (wall, ${m.workers} worker(s)), ${(m.counts.bytes / 1e6).toFixed(1)} MB PNG`);
  console.log(`  playwright ${m.playwright.version} (${m.playwright.package}), chromium ${m.browser.version}, identity stable: ${m.identityStable}`);
  if (m.counts.classifiedRequestFailures) console.log(`  failed requests classified by the probe (not compared): ${m.counts.classifiedRequestFailures} in ${m.counts.capturesWithClassified} captures`);
  const inv = m.captures.filter((r) => !r.valid);
  if (inv.length) { console.log(`  ${pad('invalid capture', 60)} problem`); for (const r of inv.slice(0, 40)) console.log(`  ${pad(r.id, 60)} ${r.problems[0]}`); if (inv.length > 40) console.log(`  … ${inv.length - 40} more in pass.json`); }
}

function loadPass(dir, overlayDir = null) {
  const f = path.join(dir, 'pass.json'); if (!fs.existsSync(f)) die(`no pass.json in ${dir}`);
  const m = readJson(f); m.dir = path.resolve(dir);
  for (const c of m.captures) c._dir = m.dir;
  m.byId = new Map(m.captures.map((c) => [c.id, c]));
  if (overlayDir) {
    const o = readJson(path.join(overlayDir, 'pass.json'));
    m.overlay = { dir: path.resolve(overlayDir), ids: o.captures.map((c) => c.id), identityStable: o.identityStable };
    for (const c of o.captures) { c._dir = path.resolve(overlayDir); c.remeasured = true; c.screen = m.byId.get(c.id) ? { ...m.byId.get(c.id), _dir: undefined } : null; m.byId.set(c.id, c); }
  }
  return m;
}
const sameBuild = (a, b) => stableJson(a.buildIdentity) === stableJson(b.buildIdentity);
const pngOf = (rec) => path.join(rec._dir, rec.file);

/**
 * Reason class of an invalid capture. Only story-error, not-ready, busy, never-settles, page-blocked and renders-nothing can be frozen into
 * invalid-control.json: they describe the story in that build. Anything else ("tool") means the tool, the list or the
 * setup failed, which is fixed, never frozen.
 */
export function reasonClass(problems = []) {
  const cls = new Set();
  for (const p of problems) {
    if (/^not ready after|Storybook still preparing/.test(p)) cls.add('not-ready');
    else if (/^failure indicator: (Storybook error display|Vite error overlay|Next\.js error)|^story render errored|ErrorBoundary fallback/.test(p)) cls.add('story-error');
    else if (/^busy indicator visible/.test(p)) cls.add('busy');
    else if (/^never settles/.test(p)) cls.add('never-settles');
    else if (/^page blocked/.test(p)) cls.add('page-blocked');
    else if (/^story renders nothing visible/.test(p)) cls.add('renders-nothing');
    else cls.add('tool');
  }
  return [...cls].sort().join('+') || 'none';
}
const freezable = (cls) => cls !== 'none' && !cls.split('+').includes('tool');

function exclusionsFrom(dirA, dirB, outFile, tile = 16, invalidOut = null) {
  const a = loadPass(dirA), b = loadPass(dirB); const problems = [];
  invalidOut = invalidOut ?? path.join(path.dirname(path.resolve(outFile)), 'invalid-control.json');
  if (!sameBuild(a, b)) problems.push('the two passes have different build identities (exclusions come from two passes of the same side)');
  if (!a.identityStable || !b.identityStable) problems.push('a pass is void: its build identity changed during the run');
  if (a.browser.version !== b.browser.version) problems.push(`browser differs: ${a.browser.version} vs ${b.browser.version}`);
  if (stableJson(a.browser.args ?? null) !== stableJson(b.browser.args ?? null)) problems.push('browser flags differ between the two passes');
  const ids = [...new Set([...a.byId.keys(), ...b.byId.keys()])].sort();
  const entries = {}; const frozen = {}; const unfreezable = []; const missing = []; const evidence = []; const identityEntries = {}; let identical = 0;
  const reviewDir = path.join(path.dirname(path.resolve(outFile)), 'review'); fs.rmSync(reviewDir, { recursive: true, force: true }); fs.mkdirSync(reviewDir, { recursive: true });
  for (const id of ids) {
    const ca = a.byId.get(id), cb = b.byId.get(id);
    if (!ca || !cb) { missing.push(id); continue; }
    if (!ca.valid || !cb.valid) {
      const clA = ca.valid ? 'valid' : reasonClass(ca.problems), clB = cb.valid ? 'valid' : reasonClass(cb.problems);
      if (clA === clB && freezable(clA)) frozen[id] = { story: ca.story, setup: ca.setup, class: clA, reason: ca.problems.join(' | '), png: ca.file ? pngOf(ca) : null, pageErrorSample: ca.pageErrorSample ?? [], ...(ca.settle?.lastChange ? { lastChange: { ...ca.settle.lastChange, panel: ca.settle.lastChange.panel ? path.join(ca._dir, ca.settle.lastChange.panel) : undefined } } : {}) };
      else unfreezable.push({ id, a: ca.valid ? 'valid' : ca.problems.join(' | '), b: cb.valid ? 'valid' : cb.problems.join(' | '), classA: clA, classB: clB });
      continue;
    }
    // identity fields that differ between the two control passes are frozen like pixels: which keys, for which capture
    const keys = differingKeys(ca, cb);
    if (keys.length) { const fa = comparedIdentity(ca), fb = comparedIdentity(cb); identityEntries[id] = { story: ca.story, setup: ca.setup, keys, a: Object.fromEntries(keys.map((k) => [k, fa[k] ?? null])), b: Object.fromEntries(keys.map((k) => [k, fb[k] ?? null])) }; }
    let ba, bb;
    try { ba = readVerified(pngOf(ca), ca.sha256); bb = readVerified(pngOf(cb), cb.sha256); } catch (e) { if (!(e instanceof EvidenceMismatch)) throw e; evidence.push(`${id}: ${e.message}`); continue; }
    if (ba.equals(bb)) { identical++; continue; }
    const ia = decodePng(ba), ib = decodePng(bb);
    const d = diffImages(ia, ib);
    if (d.differing === 0 && !d.sizeDiffers) { identical++; continue; } // same pixels, different encoding
    const review = `review/${fileSafe(id)}.png`; fs.writeFileSync(path.join(path.dirname(reviewDir), review), encodePng(threePanel(ia, ib, d.mask)));
    if (d.sizeDiffers) entries[id] = { story: ca.story, setup: ca.setup, full: true, reason: `size ${ia.width}x${ia.height} vs ${ib.width}x${ib.height}`, pixels: d.differing, rects: [], review };
    else entries[id] = { story: ca.story, setup: ca.setup, full: false, reason: 'pixels', pixels: d.differing, rects: maskToRects(d.mask, d.width, d.height, tile), review };
  }
  if (missing.length) problems.push(`${missing.length} captures missing from one pass (inventory differs)`);
  if (evidence.length) problems.push(`${evidence.length} PNG(s) do not match their recorded hash (evidence changed after the pass): ${evidence.slice(0, 3).join('; ')}`);
  if (unfreezable.length) problems.push(`${unfreezable.length} invalid captures cannot be frozen (invalid in one pass only, different reason classes, or a tool reason): fix them`);
  const remeasured = a.captures.filter((r) => r.remeasured).length;
  const from = { a: a.dir, b: b.dir, buildIdentity: a.buildIdentity, browser: a.browser.version, playwright: a.playwright.version, workers: a.workers, remeasuredWithOneWorker: remeasured };
  const out = {
    tool: 'pixel-sweep', version: 1, kind: 'exclusions', createdAt: new Date().toISOString(), tile, from,
    counts: { captures: ids.length, compared: ids.length - Object.keys(frozen).length - unfreezable.length - missing.length, identical, excluded: Object.keys(entries).length, identityExcluded: Object.keys(identityEntries).length, invalidFrozen: Object.keys(frozen).length, invalidUnfrozen: unfreezable.length, missing: missing.length },
    problems, invalidControl: path.resolve(invalidOut), unfreezable, missing, entries,
    // identity fields that differ between the control passes (loaded font faces, font hashes, failed requests …),
    // frozen per capture; compare ignores exactly these keys for exactly these captures
    identity: { count: Object.keys(identityEntries).length, entries: identityEntries },
  };
  writeJson(outFile, out);
  const inv = { tool: 'pixel-sweep', version: 1, kind: 'invalid-control', createdAt: out.createdAt, from, count: Object.keys(frozen).length, byClass: {}, entries: frozen };
  for (const e of Object.values(frozen)) inv.byClass[e.class] = (inv.byClass[e.class] ?? 0) + 1;
  writeJson(invalidOut, inv);
  fs.writeFileSync(path.join(path.dirname(reviewDir), 'review.html'), reviewHtml(out, inv, path.dirname(reviewDir)));
  console.log(`\nexclusions: ${out.counts.excluded} of ${out.counts.compared} compared captures differ between the two passes → ${outFile}`);
  for (const [id, e] of Object.entries(entries).sort((p, q) => q[1].pixels - p[1].pixels).slice(0, 20)) console.log(`  ${pad(id, 60)} ${pad(e.pixels, 9)} ${e.full ? e.reason : `${e.rects.length} rect(s)`}`);
  console.log(`identity fields differing between the passes, frozen: ${Object.keys(identityEntries).length} capture(s)${Object.keys(identityEntries).length ? `: ${Object.entries(identityEntries).slice(0, 8).map(([k, e]) => `${k} [${e.keys.join(', ')}]`).join('; ')}` : ''}`);
  console.log(`invalid on the control, frozen: ${inv.count} (${Object.entries(inv.byClass).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'}) → ${invalidOut}`);
  for (const u of unfreezable.slice(0, 20)) console.log(`  UNFREEZABLE ${pad(u.id, 60)} ${u.classA} / ${u.classB}`);
  for (const p of problems) console.log(`  PROBLEM: ${p}`);
  console.log(`  review: ${path.join(path.dirname(reviewDir), 'review.html')}`);
  return { ok: problems.length === 0, out };
}

function reviewHtml(ex, inv, dir) {
  const rel = (p) => (p ? path.relative(dir, p) : null);
  const exRows = Object.entries(ex.entries).sort((p, q) => q[1].pixels - p[1].pixels).map(([id, e]) => `<section class="row"><h2>${esc(id)} <small>${e.pixels.toLocaleString('en')} px · ${e.full ? esc(e.reason) : `${e.rects.length} rect(s)`}</small></h2><a href="${esc(e.review)}"><img loading="lazy" src="${esc(e.review)}" alt="pass 1 | pass 2 | difference"></a></section>`).join('\n');
  const invRows = Object.entries(inv.entries).sort((p, q) => (p[1].class < q[1].class ? -1 : p[1].class > q[1].class ? 1 : p[0] < q[0] ? -1 : 1)).map(([id, e]) => `<tr><td><code>${esc(id)}</code></td><td>${esc(e.class)}</td><td>${esc(e.reason)}${e.pageErrorSample?.length ? `<br><small>${esc(e.pageErrorSample.join(' / '))}</small>` : ''}</td><td>${e.png ? `<a href="${esc(rel(e.png))}">png</a>` : ''}${e.lastChange?.panel ? ` · <a href="${esc(rel(e.lastChange.panel))}">last two shots</a>` : ''}</td></tr>`).join('\n');
  const idRows = Object.entries(ex.identity?.entries ?? {}).map(([id, e]) => `<tr><td><code>${esc(id)}</code></td><td>${e.keys.map((k) => `<code>${esc(k)}</code><br><small>pass 1: ${esc(String(e.a[k]).slice(0, 300))}<br>pass 2: ${esc(String(e.b[k]).slice(0, 300))}</small>`).join('<br>')}</td></tr>`).join('\n');
  const unRows = ex.unfreezable.map((u) => `<tr><td><code>${esc(u.id)}</code></td><td>${esc(u.classA)} / ${esc(u.classB)}</td><td>${esc(u.a)}<br>${esc(u.b)}</td></tr>`).join('\n');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Control exclusions review</title>
<style>:root{color-scheme:light dark;--bg:#fff;--fg:#111;--mut:#666;--line:#ddd}@media (prefers-color-scheme:dark){:root{--bg:#111;--fg:#eee;--mut:#aaa;--line:#333}}
body{background:var(--bg);color:var(--fg);font:14px/1.45 system-ui,sans-serif;margin:0;padding:16px}h1{font-size:20px}h2{font-size:15px;margin:0 0 6px;word-break:break-all}small{color:var(--mut);font-weight:normal}
.row{border-top:1px solid var(--line);padding:12px 0}.row img{max-width:100%;border:1px solid var(--line)}table{border-collapse:collapse;width:100%}td{padding:4px 10px 4px 0;border-top:1px solid var(--line);vertical-align:top;word-break:break-word}code{font-size:12px}</style></head><body>
<h1>Control: exclusions and frozen invalid captures</h1>
<p>Build ${esc(JSON.stringify(ex.from.buildIdentity.buildIdFileSha256 ?? ex.from.buildIdentity.buildId ?? ''))} · Chromium ${esc(ex.from.browser)} · Playwright ${esc(ex.from.playwright)} · ${ex.from.workers} worker(s), ${ex.from.remeasuredWithOneWorker} captures re-measured with 1 worker</p>
<p>${ex.counts.captures} captures · ${ex.counts.identical} identical · <b>${ex.counts.excluded} excluded</b> · <b>${ex.counts.identityExcluded ?? 0} with frozen identity keys</b> · <b>${inv.count} invalid, frozen</b> (${Object.entries(inv.byClass).map(([k, v]) => `${esc(k)} ${v}`).join(', ') || 'none'}) · ${ex.counts.invalidUnfrozen} invalid, NOT frozen · ${ex.counts.missing} missing</p>
${ex.problems.length ? `<ul>${ex.problems.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
<h2>Invalid on the control (frozen)</h2>${invRows ? `<table><tr><th>capture</th><th>class</th><th>reason</th><th></th></tr>${invRows}</table>` : '<p>None.</p>'}
${unRows ? `<h2>Invalid, not freezable</h2><table>${unRows}</table>` : ''}
<h2>Identity fields that differ between the control passes (frozen per capture)</h2>${idRows ? `<table><tr><th>capture</th><th>keys (pass 1 / pass 2)</th></tr>${idRows}</table>` : '<p>None.</p>'}
<h2>Excluded (the two control passes differ), largest first</h2><p>Panels: pass 1 | pass 2 | differing pixels in red.</p>${exRows || '<p>None.</p>'}
</body></html>\n`;
}

const PASSING = new Set(['same-bytes', 'same-pixels', 'excluded-only', 'excluded-whole', 'invalid-frozen']);

function compareSides(controlDir, candidateDir, outDir, o = {}) {
  const { exclusions = null, exclusionsPath = null, invalidControl = null, invalidControlPath = null, controlOverlay = null, screen = null } = o;
  const a = loadPass(controlDir, controlOverlay), b = loadPass(candidateDir); outDir = path.resolve(outDir);
  fs.rmSync(outDir, { recursive: true, force: true }); fs.mkdirSync(path.join(outDir, 'diff'), { recursive: true });
  const runProblems = [];
  if (a.browser.version !== b.browser.version) runProblems.push(`browser build differs: control ${a.browser.version}, candidate ${b.browser.version}`);
  if (a.playwright.version !== b.playwright.version) runProblems.push(`Playwright differs: control ${a.playwright.version}, candidate ${b.playwright.version}`);
  if (stableJson(a.browser.args ?? null) !== stableJson(b.browser.args ?? null)) runProblems.push(`browser flags differ: control ${JSON.stringify(a.browser.args ?? null)}, candidate ${JSON.stringify(b.browser.args ?? null)} (the raster path differs)`);
  if (!a.identityStable) runProblems.push('control pass is void: its build identity changed during the run');
  if (a.overlay && !a.overlay.identityStable) runProblems.push('control re-measurement is void: the served control build is not the control pass\'s');
  if (!b.identityStable) runProblems.push('candidate pass is void: its build identity changed during the run');
  if (stableJson(a.viewport) !== stableJson(b.viewport) || a.fixedTime !== b.fixedTime) runProblems.push('viewport or fixed time differs between the sides');
  const ex = exclusions?.entries ?? {};
  const frozen = invalidControl?.entries ?? {};
  const ids = [...new Set([...a.byId.keys(), ...b.byId.keys()])].sort();
  for (const id of Object.keys(frozen)) if (!a.byId.has(id) && !b.byId.has(id)) runProblems.push(`frozen invalid id ${id} is in neither inventory`);
  const rows = [];
  for (const id of ids) {
    const ca = a.byId.get(id), cb = b.byId.get(id); const row = { id, story: (ca ?? cb).story, setup: (ca ?? cb).setup, status: '', pixels: 0, excludedPixels: 0, notes: [] };
    rows.push(row);
    if (!ca) { row.status = 'missing-in-control'; continue; }
    if (!cb) { row.status = 'missing-in-candidate'; continue; }
    if (frozen[id]) {
      const f = frozen[id]; const clA = ca.valid ? 'valid' : reasonClass(ca.problems), clB = cb.valid ? 'valid' : reasonClass(cb.problems);
      row.notes.push(`frozen: ${f.class} (${f.reason})`);
      if (clA !== f.class) { row.status = 'frozen-invalid-control-changed'; row.notes.push(`control now ${clA}: ${ca.valid ? '' : ca.problems.join(' | ')}`); }
      else if (cb.valid) { row.status = 'frozen-invalid-now-valid'; row.notes.push('the candidate renders it: refreeze invalid-control.json from a new control'); }
      else if (clB !== f.class) { row.status = 'frozen-invalid-class-changed'; row.notes.push(`candidate: ${clB}: ${cb.problems.join(' | ')}`); }
      else row.status = 'invalid-frozen';
      continue;
    }
    if (!ca.valid || !cb.valid) { row.status = !ca.valid ? 'invalid-control' : 'invalid-candidate'; row.notes = [...(ca.valid ? [] : ca.problems.map((p) => `control: ${p}`)), ...(cb.valid ? [] : cb.problems.map((p) => `candidate: ${p}`))]; continue; }
    const frozenKeys = new Set(exclusions?.identity?.entries?.[id]?.keys ?? []);
    const idKeys = differingKeys(ca, cb, frozenKeys);
    if (idKeys.length) { const fa = comparedIdentity(ca), fb = comparedIdentity(cb); row.notes.push('identity differs: ' + idKeys.slice(0, 4).map((k) => `${k}: ${fa[k] ?? '∅'} → ${fb[k] ?? '∅'}`).join('; ') + (idKeys.length > 4 ? ` (+${idKeys.length - 4})` : '')); }
    if (frozenKeys.size && differingKeys(ca, cb).length) row.identityExcluded = [...frozenKeys];
    let ba, bb;
    try { ba = readVerified(pngOf(ca), ca.sha256); bb = readVerified(pngOf(cb), cb.sha256); } catch (e) { if (!(e instanceof EvidenceMismatch)) throw e; row.status = 'evidence-mismatch'; row.notes.push(e.message); continue; }
    if (ba.equals(bb)) { row.status = row.notes.length ? 'identity-mismatch' : 'same-bytes'; continue; }
    const ia = decodePng(ba), ib = decodePng(bb);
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
  for (const r of rows) { const rc = b.byId.get(r.id); if (rc?.remeasured) r.remeasured = true; }
  const failing = rows.filter((r) => !PASSING.has(r.status));
  const counts = {}; for (const r of rows) counts[r.status] = (counts[r.status] ?? 0) + 1;
  let screenSummary = null;
  if (screen) {
    const fin = new Map(rows.map((r) => [r.id, r]));
    const srows = screen.rows.filter((r) => !PASSING.has(r.status) && !r.status.startsWith('missing')).map((r) => {
      const f = fin.get(r.id); return { id: r.id, screenStatus: r.status, screenPixels: r.pixels, finalStatus: f?.status, finalPixels: f?.pixels ?? 0, loadSensitive: !!f && PASSING.has(f.status) };
    });
    screenSummary = { workers: screen.candidate.workers, flagged: srows.length, loadSensitive: srows.filter((r) => r.loadSensitive).length, stillFailing: srows.filter((r) => !r.loadSensitive).length, controlRemeasure: a.overlay?.dir ?? null, rows: srows };
  }
  const report = {
    tool: 'pixel-sweep', version: 1, kind: 'compare', createdAt: new Date().toISOString(),
    control: { dir: a.dir, buildIdentity: a.buildIdentity, browser: a.browser.version, playwright: a.playwright.version, captures: a.captures.length, workers: a.workers, overlay: a.overlay ?? null },
    candidate: { dir: b.dir, buildIdentity: b.buildIdentity, browser: b.browser.version, playwright: b.playwright.version, captures: b.captures.length, workers: b.workers },
    exclusions: exclusionsPath ? { file: path.resolve(exclusionsPath), count: Object.keys(ex).length, identityCount: exclusions?.identity?.count ?? 0 } : null,
    invalidControl: invalidControlPath ? { file: path.resolve(invalidControlPath), count: Object.keys(frozen).length } : null,
    ok: failing.length === 0 && runProblems.length === 0, runProblems, counts,
    changedPixelsOutsideExclusions: rows.reduce((s, r) => s + (r.status === 'differs' || r.status === 'size-differs' ? r.pixels : 0), 0),
    classifiedRequestFailures: { control: a.captures.reduce((s, r) => s + (r.requestsClassified?.length ?? 0), 0), candidate: b.captures.reduce((s, r) => s + (r.requestsClassified?.length ?? 0), 0) },
    screen: screenSummary,
    rows: rows.sort((p, q) => Number(PASSING.has(p.status)) - Number(PASSING.has(q.status)) || q.pixels - p.pixels || (p.id < q.id ? -1 : 1)),
  };
  writeJson(path.join(outDir, 'report.json'), report);
  fs.writeFileSync(path.join(outDir, 'report.html'), reportHtml(report, a, b, outDir));
  console.log(`\ncompare: ${rows.length} captures; ${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(', ')}; changed pixels outside exclusions ${report.changedPixelsOutsideExclusions}; ${report.ok ? 'PASS' : 'FAIL'}`);
  if (report.classifiedRequestFailures.control || report.classifiedRequestFailures.candidate) console.log(`  failed requests classified by the probe (not compared): control ${report.classifiedRequestFailures.control}, candidate ${report.classifiedRequestFailures.candidate}`);
  if (screenSummary) console.log(`  screen (${screenSummary.workers} workers): ${screenSummary.flagged} flagged, ${screenSummary.loadSensitive} pass when re-measured with 1 worker on both sides (load-sensitive), ${screenSummary.stillFailing} still fail`);
  for (const r of failing.slice(0, 30)) console.log(`  ${pad(r.status, 20)} ${pad(r.id, 60)} ${r.pixels || ''} ${r.notes[0] ?? ''}`);
  if (failing.length > 30) console.log(`  … ${failing.length - 30} more in report.json`);
  for (const p of runProblems) console.log(`  PROBLEM: ${p}`);
  console.log(`  report: ${path.join(outDir, 'report.html')}`);
  return { ok: report.ok, report };
}

/** Joins part pass dirs (one sweep split over several locked runs) into one pass dir. */
function mergePasses(outDir, parts, listFile) {
  if (!parts?.length) die('merge needs part pass dirs');
  outDir = path.resolve(outDir);
  const ms = parts.map((d) => loadPass(d)); const problems = [];
  const key = (m) => stableJson({ b: m.buildIdentity, br: m.browser.version, ba: m.browser.args ?? null, pw: m.playwright.version, v: m.viewport, t: m.fixedTime, probe: m.probe, po: m.probeOptions, w: m.workers });
  for (const m of ms.slice(1)) if (key(m) !== key(ms[0])) problems.push(`${m.dir}: build identity, browser, Playwright, viewport, clock, probe or workers differ from ${ms[0].dir}`);
  for (const m of ms) if (!m.identityStable) problems.push(`${m.dir} is void (build identity changed during the run)`);
  const seen = new Map(); const captures = [];
  for (const m of ms) for (const c of m.captures) { if (seen.has(c.id)) problems.push(`${c.id} in ${seen.get(c.id)} and ${m.dir}`); else { seen.set(c.id, m.dir); captures.push(c); } }
  let order = null;
  if (listFile) {
    const { captures: list } = loadList(listFile); order = new Map(list.map((c, i) => [c.id, i]));
    const missing = list.filter((c) => !seen.has(c.id)).map((c) => c.id); const extra = captures.filter((c) => !order.has(c.id)).map((c) => c.id);
    if (missing.length) problems.push(`${missing.length} capture(s) of the list in no part, e.g. ${missing.slice(0, 3).join(', ')}`);
    if (extra.length) problems.push(`${extra.length} capture(s) not in the list, e.g. ${extra.slice(0, 3).join(', ')}`);
    captures.sort((p, q) => (order.get(p.id) ?? 1e9) - (order.get(q.id) ?? 1e9));
  }
  if (problems.length) throw new Error(`merge refused: ${problems.slice(0, 5).join('; ')}${problems.length > 5 ? ` (+${problems.length - 5})` : ''}`);
  // every PNG is checked against its recorded hash before it is linked into the merged pass
  for (const c of captures) {
    try { if (c.file) readVerified(path.join(c._dir, c.file), c.sha256); if (c.screen?.file && c.screen.sha256) readVerified(path.join(c._dir, c.screen.file), c.screen.sha256); }
    catch (e) { if (!(e instanceof EvidenceMismatch)) throw e; problems.push(`${c.id}: ${e.message}`); }
  }
  if (problems.length) throw new Error(`merge refused: ${problems.slice(0, 5).join('; ')}${problems.length > 5 ? ` (+${problems.length - 5})` : ''}`);
  fs.rmSync(outDir, { recursive: true, force: true });
  const link = (rec, file) => { if (!file) return; const to = path.join(outDir, file); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.linkSync(path.join(rec._dir, file), to); };
  for (const c of captures) { link(c, c.file); if (c.screen?.file && c.screen.file !== c.file) link(c, c.screen.file); }
  const clean = captures.map(({ _dir, ...c }) => c);
  const invalid = clean.filter((c) => !c.valid).length;
  const first = ms[0];
  const meta = {
    ...Object.fromEntries(Object.entries(first).filter(([k]) => !['captures', 'byId', 'dir', 'overlay', 'remeasure'].includes(k))),
    mode: 'merged', parts: ms.map((m) => ({ dir: m.dir, captures: m.captures.length, wallMs: m.wallMs, remeasure: m.remeasure ? { ids: m.remeasure.ids.length, wallMs: m.remeasure.wallMs } : null, started: m.started, finished: m.finished })),
    list: listFile ? path.resolve(listFile) : first.list,
    started: ms.map((m) => m.started).sort()[0], finished: ms.map((m) => m.finished).sort().at(-1),
    wallMs: ms.reduce((s, m) => s + m.wallMs, 0), remeasureWallMs: ms.reduce((s, m) => s + (m.remeasure?.wallMs ?? 0), 0),
    msPerCapture: +(ms.reduce((s, m) => s + m.wallMs, 0) / Math.max(1, clean.length)).toFixed(1),
    remeasured: clean.filter((c) => c.remeasured).length,
    identityStable: true,
    counts: { captures: clean.length, valid: clean.length - invalid, invalid, bytes: clean.reduce((s, c) => s + (c.bytes ?? 0), 0) },
    captures: clean,
  };
  writeJson(path.join(outDir, 'pass.json'), meta);
  console.log(`merge: ${ms.length} parts → ${clean.length} captures (${invalid} invalid, ${meta.remeasured} re-measured with 1 worker)${listFile ? ', inventory equals the list' : ''} → ${outDir}`);
  return meta;
}

/** The compared identity of a record (identity, requests, page-error count) as flat key → JSON value. */
function comparedIdentity(rec) { return { ...flatten(rec.identity ?? {}, 'identity'), ...flatten(rec.requests ?? {}, 'requests'), pageErrors: JSON.stringify(rec.pageErrors ?? 0) }; }
function differingKeys(a, b, skip = new Set()) {
  const fa = comparedIdentity(a), fb = comparedIdentity(b);
  return [...new Set([...Object.keys(fa), ...Object.keys(fb)])].filter((k) => !skip.has(k) && fa[k] !== fb[k]).sort();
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
  const rowsHtml = r.rows.filter((x) => !PASSING.has(x.status)).map((x) => `
<section class="row ${esc(x.status)}"><h2>${esc(x.id)} <small>${esc(x.status)}${x.pixels ? ` · ${x.pixels.toLocaleString('en')} px${x.share !== undefined ? ` (${(x.share * 100).toFixed(3)} %)` : ''}` : ''}${x.excludedPixels ? ` · ${x.excludedPixels.toLocaleString('en')} px inside exclusions` : ''}</small></h2>
${x.notes.length ? `<ul>${x.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
${x.diff ? `<a href="${esc(x.diff)}"><img loading="lazy" src="${esc(x.diff)}" alt="control | candidate | difference"></a>` : ''}
${!x.diff && a.byId.get(x.id)?.file ? `<p>control: <a href="${esc(rel(pngOf(a.byId.get(x.id))))}">png</a>${b.byId.get(x.id)?.file ? ` · candidate: <a href="${esc(rel(pngOf(b.byId.get(x.id))))}">png</a>` : ''}</p>` : ''}
</section>`).join('\n');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Pixel sweep report</title>
<style>:root{color-scheme:light dark;--bg:#fff;--fg:#111;--mut:#666;--bad:#c00;--line:#ddd}@media (prefers-color-scheme:dark){:root{--bg:#111;--fg:#eee;--mut:#aaa;--bad:#f66;--line:#333}}
body{background:var(--bg);color:var(--fg);font:14px/1.45 system-ui,sans-serif;margin:0;padding:16px}h1{font-size:20px}h2{font-size:15px;margin:0 0 6px;word-break:break-all}small{color:var(--mut);font-weight:normal}
.row{border-top:1px solid var(--line);padding:12px 0}.row img{max-width:100%;border:1px solid var(--line)}li{color:var(--bad)}code{font-size:12px}table{border-collapse:collapse}td{padding:2px 10px 2px 0}</style></head><body>
<h1>Pixel sweep: ${r.ok ? 'PASS' : 'FAIL'}</h1>
<table><tr><td>control</td><td><code>${esc(r.control.dir)}</code></td></tr><tr><td>candidate</td><td><code>${esc(r.candidate.dir)}</code></td></tr>
<tr><td>exclusions</td><td>${r.exclusions ? `<code>${esc(r.exclusions.file)}</code> (${r.exclusions.count})` : 'none'}</td></tr>
<tr><td>invalid on the control (frozen)</td><td>${r.invalidControl ? `<code>${esc(r.invalidControl.file)}</code> (${r.invalidControl.count})` : 'none'}</td></tr>
<tr><td>workers</td><td>control ${r.control.workers ?? '?'}, candidate ${r.candidate.workers ?? '?'}${r.control.overlay ? `; ${r.control.overlay.ids.length} control captures re-measured with 1 worker (<code>${esc(r.control.overlay.dir)}</code>)` : ''}</td></tr>
<tr><td>counts</td><td>${Object.entries(r.counts).map(([k, v]) => `${esc(k)} ${v}`).join(' · ')}</td></tr>
<tr><td>changed pixels outside exclusions</td><td>${r.changedPixelsOutsideExclusions.toLocaleString('en')}</td></tr>
<tr><td>failed requests classified by the probe (not compared)</td><td>control ${r.classifiedRequestFailures?.control ?? 0}, candidate ${r.classifiedRequestFailures?.candidate ?? 0}</td></tr></table>
${r.runProblems.length ? `<ul>${r.runProblems.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
${r.screen ? `<h2>Screen (${r.screen.workers} workers) and 1-worker re-measurement</h2><p>${r.screen.flagged} flagged by the screen · ${r.screen.loadSensitive} pass when re-measured on both sides (load-sensitive) · ${r.screen.stillFailing} still fail</p>
<table><tr><th>capture</th><th>screen</th><th>re-measured</th></tr>${r.screen.rows.map((x) => `<tr><td><code>${esc(x.id)}</code></td><td>${esc(x.screenStatus)} ${x.screenPixels || ''}</td><td>${esc(x.finalStatus)} ${x.finalPixels || ''}${x.loadSensitive ? ' (load-sensitive)' : ''}</td></tr>`).join('')}</table>` : ''}
<p>Failures first, then by changed pixels (largest first). Panels: control | candidate | differing pixels in red.</p>
${rowsHtml || '<p>No differences.</p>'}
</body></html>\n`;
}


// ───────────────────────────── selftest ─────────────────────────────
/**
 * Regression cases on synthetic passes (no browser): the rules of compare / exclusions / merge / requests that have
 * failed or been reported once. `node pixel-sweep.mjs selftest [--out <dir>]` exits 1 when a case fails. The browser-level
 * cases (an injected CSS rule must fail; an emulated load-sensitive capture must pass after re-measurement) use
 * pixel-sweep-selftest-probe.mjs against a real build (README).
 */
async function selftest() {
  const os = await import('node:os');
  const root = path.resolve(args['--out'] ?? fs.mkdtempSync(path.join(os.tmpdir(), 'pixel-sweep-selftest-')));
  fs.rmSync(root, { recursive: true, force: true }); fs.mkdirSync(root, { recursive: true });
  const quiet = console.log; const results = [];
  const img = (w, h, f) => { const data = Buffer.alloc(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.set(f(x, y), (y * w + x) * 4); return { width: w, height: h, data }; };
  const base = img(64, 32, (x, y) => (x > 10 && x < 30 && y > 5 && y < 20 ? [0, 98, 255, 255] : [255, 255, 255, 255]));
  const dot = (src, x, y, rgba = [255, 0, 0, 255]) => { const c = { ...src, data: Buffer.from(src.data) }; c.data.set(rgba, (y * c.width + x) * 4); return c; };
  const ERR = 'failure indicator: Storybook error display (story threw or failed to load)';
  const meta = (over = {}) => ({ tool: 'pixel-sweep', version: 1, mode: 'capture', list: 'synthetic', started: '2026-01-01T00:00:00Z', finished: '2026-01-01T00:00:01Z', wallMs: 1000, msPerCapture: 1,
    playwright: { package: 'playwright', version: '0.0.0' }, browser: { name: 'chromium', version: '1.0', args: ['--disable-gpu'] }, viewport: { width: 64, height: 32 }, fixedTime: '2026-01-15T12:00:00.000Z',
    probe: null, probeOptions: {}, workers: 1, buildIdentity: { buildId: 'synthetic', fingerprint: {} }, identityStable: true, ...over });
  const mkPass = (name, recs, over = {}) => {
    const dir = path.join(root, name); fs.mkdirSync(path.join(dir, 'png'), { recursive: true });
    const captures = recs.map((r) => {
      const rec = { id: r.id, story: r.id.split('@')[0], setup: r.id.split('@')[1] ?? null, valid: r.valid ?? true, problems: r.problems ?? [], identity: r.identity ?? { fonts: ['Inter|400|normal'] }, requests: r.requests ?? { failed: [], external: [], fontSha256: [] }, pageErrors: 0 };
      if (r.img) { const png = encodePng(r.img); rec.file = `png/${fileSafe(r.id)}.png`; fs.writeFileSync(path.join(dir, rec.file), png); rec.sha256 = sha256(png); rec.width = r.img.width; rec.height = r.img.height; rec.bytes = png.length; }
      return rec;
    });
    const invalid = captures.filter((c) => !c.valid).length;
    writeJson(path.join(dir, 'pass.json'), { ...meta(over), counts: { captures: captures.length, valid: captures.length - invalid, invalid, bytes: 0 }, captures });
    return dir;
  };
  const check = (name, ok, detail = '') => results.push({ name, ok: !!ok, detail });
  const run = (fn) => { console.log = () => {}; try { return fn(); } finally { console.log = quiet; } };
  const statusOf = (rep, id) => rep.rows.find((r) => r.id === id)?.status;
  const side = (name, over = {}, recOver = {}) => mkPass(name, [
    { id: 's1@x', img: base }, { id: 's2@x', img: base }, { id: 's3@x', img: dot(base, 50, 25) },
    { id: 'broken@x', valid: false, problems: [ERR] }, { id: 'flaky@x', img: base },
  ].map((r) => ({ ...r, ...(recOver[r.id] ?? {}) })), over);

  check('PNG encode/decode round trip is lossless', decodePng(encodePng(base)).data.equals(base.data));
  check('reason classes (never-settles, page-blocked freezable; capture hung, identity = tool)', reasonClass(['never settles: x']) === 'never-settles' && reasonClass(['page blocked: x']) === 'page-blocked'
    && reasonClass(['capture hung: x']) === 'tool' && reasonClass([ERR]) === 'story-error' && reasonClass(['theme identity: x']) === 'tool');

  // control pair
  const A = side('ctl-a'), B = side('ctl-b', {}, { 's3@x': { img: dot(base, 51, 25) } });
  const ex = run(() => exclusionsFrom(A, B, path.join(root, 'ctl/exclusions.json'), 16, path.join(root, 'ctl/invalid-control.json')));
  check('exclusions: a capture that differs between the control passes is excluded', ex.ok && ex.out.counts.excluded === 1 && ex.out.entries['s3@x']?.pixels === 2);
  const inv = readJson(path.join(root, 'ctl/invalid-control.json'));
  check('invalid-control: invalid in both passes with a story class is frozen', inv.count === 1 && inv.entries['broken@x']?.class === 'story-error');
  const exT = run(() => exclusionsFrom(A, side('ctl-b-tool', {}, { 'flaky@x': { valid: false, problems: ['theme identity: body not found'], img: undefined } }), path.join(root, 'ctl-t/exclusions.json'), 16, path.join(root, 'ctl-t/invalid-control.json')));
  check('exclusions: invalid in one pass only / a tool reason is never frozen and fails', !exT.ok && exT.out.counts.invalidUnfrozen === 1);
  check('exclusions: passes with different browser flags are refused', !run(() => exclusionsFrom(A, side('ctl-b-flags', { browser: { name: 'chromium', version: '1.0', args: [] } }), path.join(root, 'ctl-f/exclusions.json'))).ok);
  const Bx = side('ctl-b-tamper'); fs.writeFileSync(path.join(Bx, 'png', `${fileSafe('s1@x')}.png`), encodePng(dot(base, 0, 0)));
  check('exclusions: a PNG that does not match its recorded hash fails (not excluded)', !run(() => exclusionsFrom(A, Bx, path.join(root, 'ctl-x/exclusions.json'))).ok);

  // candidates against the control
  const opts = { exclusions: readJson(path.join(root, 'ctl/exclusions.json')), exclusionsPath: path.join(root, 'ctl/exclusions.json'), invalidControl: inv, invalidControlPath: path.join(root, 'ctl/invalid-control.json') };
  const cmp = (name, cand) => run(() => compareSides(A, cand, path.join(root, `cmp-${name}`), opts)).report;
  const r1 = cmp('same', side('cand-same', {}, { 's3@x': { img: dot(base, 52, 25) } }));
  check('compare: a difference only inside an exclusion, and the frozen invalid reproduced, pass', r1.ok && statusOf(r1, 's3@x') === 'excluded-only' && statusOf(r1, 'broken@x') === 'invalid-frozen', JSON.stringify(r1.counts));
  const r2 = cmp('pixel', side('cand-pixel', {}, { 's1@x': { img: dot(base, 2, 2, [254, 255, 255, 255]) } }));
  check('compare: one channel off by 1 in one pixel outside the exclusions fails (threshold 0)', !r2.ok && statusOf(r2, 's1@x') === 'differs' && r2.rows.find((r) => r.id === 's1@x').pixels === 1);
  const tam = side('cand-tamper');
  fs.writeFileSync(path.join(tam, 'png', `${fileSafe('s2@x')}.png`), encodePng(dot(base, 3, 3)));
  const r3 = cmp('tamper', tam);
  check('compare: a PNG replaced after its pass was written fails (bytes re-hashed, never trusted from pass.json)', !r3.ok && statusOf(r3, 's2@x') === 'evidence-mismatch');
  const f1 = path.join(tam, 'png', `${fileSafe('s1@x')}.png`); fs.writeFileSync(f1, fs.readFileSync(f1).subarray(0, 40));
  check('compare: a truncated PNG fails', statusOf(cmp('tamper2', tam), 's1@x') === 'evidence-mismatch');
  check('compare: a frozen invalid id that renders on the candidate fails', statusOf(cmp('fixed', side('cand-fixed', {}, { 'broken@x': { valid: true, problems: [], img: base } })), 'broken@x') === 'frozen-invalid-now-valid');
  check('compare: a frozen invalid id with another reason class fails', statusOf(cmp('class', side('cand-class', {}, { 'broken@x': { problems: ['never settles: x'] } })), 'broken@x') === 'frozen-invalid-class-changed');
  check('compare: an invalid capture outside the frozen list fails', statusOf(cmp('newinv', side('cand-newinv', {}, { 's1@x': { valid: false, problems: [ERR], img: undefined } })), 's1@x') === 'invalid-candidate');
  check('compare: a capture missing on one side fails', !cmp('missing', mkPass('cand-missing', [{ id: 's1@x', img: base }])).ok);
  check('compare: sides captured with different browser flags fail', cmp('flags', side('cand-flags', { browser: { name: 'chromium', version: '1.0', args: [] } })).runProblems.some((p) => /browser flags differ/.test(p)));

  // identity differences frozen from the control
  const IA = side('id-a'), IB = side('id-b', {}, { 's2@x': { identity: { fonts: ['Inter|400|normal', 'Inter|700|normal'] } } });
  const exI = run(() => exclusionsFrom(IA, IB, path.join(root, 'id/exclusions.json'), 16, path.join(root, 'id/invalid-control.json')));
  check('exclusions: an identity field that differs between the control passes is frozen with its key', exI.ok && exI.out.identity.count === 1 && exI.out.identity.entries['s2@x']?.keys.join() === 'identity.fonts');
  const idOpts = { ...opts, exclusions: readJson(path.join(root, 'id/exclusions.json')) };
  const rI1 = run(() => compareSides(IA, side('id-c1', {}, { 's2@x': { identity: { fonts: [] } } }), path.join(root, 'cmp-id1'), idOpts)).report;
  check('compare: a difference in a frozen identity key of that capture passes', rI1.ok, JSON.stringify(rI1.counts));
  const rI2 = run(() => compareSides(IA, side('id-c2', {}, { 's1@x': { identity: { fonts: [] } } }), path.join(root, 'cmp-id2'), idOpts)).report;
  check('compare: the same key differing on another capture fails', !rI2.ok && statusOf(rI2, 's1@x') === 'identity-mismatch');
  const rI3 = run(() => compareSides(IA, side('id-c3', {}, { 's2@x': { requests: { failed: ['net::ERR_FAILED /x'], external: [], fontSha256: [] } } }), path.join(root, 'cmp-id3'), idOpts)).report;
  check('compare: another key differing on the frozen capture fails', !rI3.ok && statusOf(rI3, 's2@x') === 'identity-mismatch');

  // merge
  const pa = mkPass('part-a', [{ id: 's1@x', img: base }, { id: 's2@x', img: base }]), pb = mkPass('part-b', [{ id: 's3@x', img: base }]);
  const list5 = path.join(root, 'list5.json'); writeJson(list5, { captures: ['s1@x', 's2@x', 's3@x', 'broken@x', 'flaky@x'].map((id) => ({ id, story: id.split('@')[0] })) });
  const list3 = path.join(root, 'list3.json'); writeJson(list3, { captures: ['s1@x', 's2@x', 's3@x'].map((id) => ({ id, story: id.split('@')[0] })) });
  let ok = false; try { run(() => mergePasses(path.join(root, 'merged'), [pa, pb], list3)); ok = readJson(path.join(root, 'merged/pass.json')).counts.captures === 3; } catch { ok = false; }
  check('merge: parts whose union is the list are joined', ok);
  ok = false; try { run(() => mergePasses(path.join(root, 'merged2'), [pa, pb], list5)); } catch (e) { ok = /in no part/.test(e.message); }
  check('merge: an incomplete inventory is refused', ok);
  fs.writeFileSync(path.join(pb, 'png', `${fileSafe('s3@x')}.png`), encodePng(dot(base, 1, 1)));
  ok = false; try { run(() => mergePasses(path.join(root, 'merged3'), [pa, pb], list3)); } catch (e) { ok = /do not match pass.json/.test(e.message); }
  check('merge: a PNG that does not match its recorded hash is refused', ok);

  // known requests and the classify hook
  check('requests: a completed 500 does not satisfy a known request; 2xx does; an explicit status is exact',
    checkKnownRequests(['/api/a'], [{ url: 'http://x/api/a', status: 500 }]).length === 1 && checkKnownRequests(['/api/a'], [{ url: 'http://x/api/a', status: 204 }]).length === 0
    && checkKnownRequests([{ url: '/api/a', status: 404 }], [{ url: 'http://x/api/a', status: 404 }]).length === 0 && checkKnownRequests(['/api/b'], []).length === 1);
  check('classifyFailedRequest: a label classifies; null, no hook or a throwing hook classify nothing',
    classifyFailure({ classifyFailedRequest: () => 'prefetch' }, () => ({})) === 'prefetch' && classifyFailure({ classifyFailedRequest: () => null }, () => ({})) === null
    && classifyFailure({}, () => ({})) === null && classifyFailure({ classifyFailedRequest: () => { throw new Error('x'); } }, () => ({})) === null);

  const failed = results.filter((r) => !r.ok);
  for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.ok || !r.detail ? '' : `  (${r.detail})`}`);
  console.log(`\nselftest: ${results.length - failed.length} of ${results.length} cases pass (work dir ${root})`);
  return failed.length === 0;
}

// ───────────────────────────── main ─────────────────────────────
const isMain = import.meta.url === pathToFileURL(process.argv[1] ?? '').href;
if (isMain) {
  parseArgs(process.argv.slice(2));
  if (mode === 'selftest') process.exit((await selftest()) ? 0 : 1);
  if (mode === 'capture' || mode === 'remeasure') await capture();
  else if (mode === 'exclusions') {
    if (!args['--a'] || !args['--b'] || !args['--out']) die('exclusions needs --a, --b and --out');
    process.exit(exclusionsFrom(args['--a'], args['--b'], args['--out'], Number(args['--tile'] ?? 16), args['--invalid-out'] ?? null).ok ? 0 : 1);
  } else if (mode === 'compare') {
    if (!args['--control'] || !args['--candidate'] || !args['--out']) die('compare needs --control, --candidate and --out');
    const r = compareSides(args['--control'], args['--candidate'], args['--out'], {
      exclusions: args['--exclusions'] ? readJson(args['--exclusions']) : null, exclusionsPath: args['--exclusions'] ?? null,
      invalidControl: args['--invalid-control'] ? readJson(args['--invalid-control']) : null, invalidControlPath: args['--invalid-control'] ?? null,
      controlOverlay: args['--control-overlay'] ?? null,
    });
    process.exit(r.ok ? 0 : 1);
  } else if (mode === 'merge') {
    if (!args['--out']) die('merge needs --out');
    try { mergePasses(args['--out'], args._, args['--list']); } catch (e) { console.error(`merge: ${e.message}`); process.exit(1); }
    process.exit(0);
  }
}
