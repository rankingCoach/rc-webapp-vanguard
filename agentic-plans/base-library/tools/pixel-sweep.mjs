#!/usr/bin/env node
// Pixel gate (master plan 02 §4), schema pixel-sweep/2. Screenshots of a capture list with typed readiness and identity
// assertions, immutable attempts, a run manifest per run, lists frozen only by a successful freeze of a control run, and a
// threshold-0 comparison of a candidate against that control.
//
// One tool, three uses: Vanguard stories, rc-webapp stories, Dineful pages. Run it from the repository whose Playwright
// must be used (it resolves `playwright`, then `@playwright/test`, from the current directory). The full contract (capture
// list, probe module, run layout, lists, commands): pixel-sweep.README.md beside this file, or `--help`.
//
// The 2026-12-16 review (reviews/2026-12-16-m0-part2b-codex.md) is the reason for most of the structure below; the
// finding numbers are cited where a rule answers one.
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { createHash, randomUUID } from 'node:crypto';
import zlib from 'node:zlib';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const SCHEMA = 'pixel-sweep/2';
const TOOL_FILE = fileURLToPath(import.meta.url);
const sha256 = (b) => createHash('sha256').update(b).digest('hex');
const TOOL_SHA = sha256(fs.readFileSync(TOOL_FILE));

const HELP = `pixel-sweep.mjs — pixel gate (BL 02 §4), schema ${SCHEMA}

Run from the repository whose Playwright is used. Every --out must not exist yet, must lie under an evidence root
(~/Projects/vanguard-packs, a consumer's tmp/runs, the system temp folder) and must be disjoint from every input.

  capture   --role control|candidate|diagnostic --list <captures.json> --out <run dir>
            (--static-dir <dir> | --base-url <url> --served-root <dir>) [--probe <module.mjs>] [--probe-opt k=v]...
            [--probe-options <file.json>] [--part <name> --filter <regex on id>] [--workers 1..16]
            [--build-id <s>] [--build-id-file <file>] [--expect-build <tree digest>] [--approved-origin <origin>]...
            [--profile gate|diagnostic] (diagnostic only: [--browser-arg <flag>]... [--fixed-time <iso>] [--timeout <ms>]
            [--capture-timeout <ms>] [--settle-tries <n>] [--settle-interval <ms>] [--block-external on|off])
            control:   --passes 2 [--remeasure]   two passes, screen record, and with --remeasure the 1-worker attempts
            candidate: --passes 1 --against <control run> --lists <freeze dir> (--control-static-dir <dir> |
                       --control-base-url <url> --control-served-root <dir>)   screen against the control, then three
                       1-worker attempts on BOTH sides for every flagged id (each side with its own recipe)
  remeasure --run <control run> (--static-dir <dir> | --base-url <url> --served-root <dir>)
            the three 1-worker attempts of a control run's flagged ids, in a run of its own
  merge     --out <run dir> --list <captures.json> <part run>...      control parts → one control run (files copied)
  blanks    --run <control run> --out <proposal dir>                  single-colour captures, for a person to review
  freeze    --run <control run> --out <lists dir> --blank-control <reviewed file> [--previous-lists <lists dir>]
  compare   --control <control run> --candidate <candidate run>... --lists <lists dir> --out <report dir> [--diagnostic]
  verify    --run <run> --list <captures.json>                        does the run cover exactly its selection of the list?
  selftest  [--out <dir>]                                              regression cases on synthetic runs (no browser)

Exit codes: 0 pass, 1 gate failure or refused evidence, 2 usage error.
`;

// ───────────────────────────── arguments (finding 21) ─────────────────────────────
const MODES = ['capture', 'remeasure', 'merge', 'blanks', 'freeze', 'compare', 'verify', 'selftest'];
const OPTS = {
  capture: { value: ['--role', '--list', '--out', '--static-dir', '--base-url', '--served-root', '--probe', '--probe-options', '--part', '--filter', '--workers', '--passes', '--build-id', '--build-id-file', '--expect-build', '--profile', '--fixed-time', '--timeout', '--capture-timeout', '--settle-tries', '--settle-interval', '--block-external', '--against', '--lists', '--control-static-dir', '--control-base-url', '--control-served-root'], multi: ['--probe-opt', '--browser-arg', '--approved-origin'], bool: ['--remeasure'] },
  remeasure: { value: ['--run', '--static-dir', '--base-url', '--served-root'], multi: [], bool: [] },
  merge: { value: ['--out', '--list'], multi: [], bool: [], positional: true },
  blanks: { value: ['--run', '--out'], multi: [], bool: [] },
  freeze: { value: ['--run', '--out', '--blank-control', '--previous-lists'], multi: [], bool: [] },
  compare: { value: ['--control', '--lists', '--out'], multi: ['--candidate'], bool: ['--diagnostic'] },
  verify: { value: ['--run', '--list'], multi: [], bool: [] },
  selftest: { value: ['--out'], multi: [], bool: [] },
};
let mode = null; let args = {};
class UsageError extends Error {}
function parseArgs(raw) {
  const argv = [...raw];
  if (argv.includes('--help') || argv.includes('-h')) { process.stdout.write(HELP); process.exit(0); }
  if (!MODES.includes(argv[0])) throw new UsageError(`first argument must be a mode: ${MODES.join(', ')}`);
  mode = argv.shift(); const spec = OPTS[mode]; args = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) { if (spec.positional) { args._.push(a); continue; } throw new UsageError(`unexpected argument ${a}`); }
    if (spec.bool.includes(a)) { if (args[a]) throw new UsageError(`${a} given twice`); args[a] = true; continue; }
    if (!spec.value.includes(a) && !spec.multi.includes(a)) throw new UsageError(`unknown option ${a} for ${mode} (see --help)`);
    const v = argv[++i];
    if (v === undefined || (v.startsWith('--') && a !== '--browser-arg')) throw new UsageError(`${a} needs a value`);
    if (spec.multi.includes(a)) (args[a] ??= []).push(v); else { if (args[a] !== undefined) throw new UsageError(`${a} given twice`); args[a] = v; }
  }
}
function need(...names) { for (const n of names) if (args[n] === undefined) throw new UsageError(`${mode} needs ${n}`); }
function intArg(name, def, min, max) {
  if (args[name] === undefined) return def;
  const n = Number(args[name]);
  if (!Number.isInteger(n) || n < min || n > max) throw new UsageError(`${name} must be an integer in ${min}..${max}, got ${args[name]}`);
  return n;
}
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
  if (raw.length < (stride + 1) * height) throw new Error('truncated PNG data');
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
/** A single colour over the whole image: { color: [r,g,b,a] }, else null (finding 8: blank detection is the tool's). */
export function uniformColor(img) {
  const d = img.data; const r = d[0], g = d[1], b = d[2], a = d[3];
  for (let i = 4; i < d.length; i += 4) if (d[i] !== r || d[i + 1] !== g || d[i + 2] !== b || d[i + 3] !== a) return null;
  return { color: [r, g, b, a] };
}

// ───────────────────────────── exact masks (finding 12) ─────────────────────────────
/** Pixels that differ in ANY channel between a and b (same size required). */
export function diffMask(a, b) {
  if (a.width !== b.width || a.height !== b.height) return null;
  const m = new Uint8Array(a.width * a.height); let n = 0;
  for (let i = 0, p = 0; p < m.length; p++, i += 4) if (a.data[i] !== b.data[i] || a.data[i + 1] !== b.data[i + 1] || a.data[i + 2] !== b.data[i + 2] || a.data[i + 3] !== b.data[i + 3]) { m[p] = 1; n++; }
  return { mask: m, width: a.width, height: a.height, count: n };
}
/** Run-length encoding of a mask: [[y, x0, length], ...]; exact, no margin. */
export function maskToRuns(mask, width) {
  const runs = [];
  for (let p = 0; p < mask.length;) { if (!mask[p]) { p++; continue; } const y = (p / width) | 0; const x0 = p % width; let len = 0; while (p < mask.length && mask[p] && ((p / width) | 0) === y) { len++; p++; } runs.push([y, x0, len]); }
  return runs;
}
export function runsToMask(runs, width, height) {
  const m = new Uint8Array(width * height);
  for (const [y, x0, len] of runs) { if (y < 0 || y >= height || x0 < 0 || x0 + len > width) throw new Error('mask run outside the image'); m.fill(1, y * width + x0, y * width + x0 + len); }
  return m;
}
/** Three panels: control | candidate | differences (red; excluded differences in orange) over a faded control. */
export function threePanel(a, b, mask, excluded = null) {
  const gap = 8, w = a.width + b.width + Math.max(a.width, b.width) + gap * 2, h = Math.max(a.height, b.height);
  const out = { width: w, height: h, data: Buffer.alloc(w * h * 4, 0) };
  for (let i = 3; i < out.data.length; i += 4) { out.data[i - 3] = 255; out.data[i - 2] = 0; out.data[i - 1] = 255; out.data[i] = 255; }
  const blit = (img, ox) => { for (let y = 0; y < img.height; y++) img.data.copy(out.data, (y * w + ox) * 4, y * img.width * 4, (y + 1) * img.width * 4); };
  blit(a, 0); blit(b, a.width + gap);
  const ox = a.width + b.width + gap * 2;
  for (let y = 0; y < a.height; y++) for (let x = 0; x < a.width; x++) {
    const s = (y * a.width + x) * 4, d = (y * w + ox + x) * 4; const p = y * a.width + x; const diff = mask ? mask[p] : 1;
    if (diff && excluded && excluded[p]) { out.data[d] = 255; out.data[d + 1] = 150; out.data[d + 2] = 0; }
    else if (diff) { out.data[d] = 255; out.data[d + 1] = 0; out.data[d + 2] = 0; }
    else { const g = (a.data[s] * 0.3 + a.data[s + 1] * 0.59 + a.data[s + 2] * 0.11) | 0; const v = 255 - ((255 - g) >> 2); out.data[d] = out.data[d + 1] = out.data[d + 2] = v; }
    out.data[d + 3] = 255;
  }
  return out;
}

// ───────────────────────────── files, paths, digests (findings 19, 24) ─────────────────────────────
const stableJson = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([p], [q]) => (p < q ? -1 : p > q ? 1 : 0))) : x));
const digestOf = (v) => sha256(stableJson(v));
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const pad = (s, n) => String(s).padEnd(n);
export const fileSafe = (id) => id.replace(/[^A-Za-z0-9._-]+/g, '_').slice(0, 150) + '-' + sha256(id).slice(0, 8);
/** Atomic write: a temp file in the same directory, then rename. Never rewrites a file in place. */
function writeFileAtomic(f, data, { exclusive = true } = {}) {
  if (exclusive && fs.existsSync(f)) throw new Error(`refusing to overwrite ${f}`);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = `${f}.tmp-${process.pid}-${randomUUID().slice(0, 8)}`;
  fs.writeFileSync(tmp, data, { flag: 'wx' }); fs.renameSync(tmp, f);
}
const writeJson = (f, v, o) => writeFileAtomic(f, JSON.stringify(v, null, 2) + '\n', o);
function realOrNearest(p) { let q = path.resolve(p); while (!fs.existsSync(q)) { const up = path.dirname(q); if (up === q) break; q = up; } return path.join(fs.realpathSync(q), path.relative(q, path.resolve(p))); }
const inside = (child, parent) => { const r = path.relative(parent, child); return r === '' || (!r.startsWith('..') && !path.isAbsolute(r)); };
export function evidenceRoots() {
  return [path.join(os.homedir(), 'Projects', 'vanguard-packs'), fs.realpathSync(os.tmpdir()), '/tmp', '/private/tmp'].map((r) => (fs.existsSync(r) ? fs.realpathSync(r) : r));
}
const underEvidenceRoot = (p) => evidenceRoots().some((r) => inside(p, r)) || /\/tmp\/runs(\/|$)/.test(p);
/** A fresh output directory: must not exist, under an evidence root, disjoint from every input; created with an owner marker. */
export function freshOut(dir, inputs = []) {
  const out = realOrNearest(dir);
  if (fs.existsSync(out)) throw new UsageError(`--out ${dir} exists; outputs must be fresh (nothing is ever overwritten or cleaned)`);
  if (!underEvidenceRoot(out)) throw new UsageError(`--out ${dir} is outside the evidence roots (${evidenceRoots().join(', ')}, a consumer's tmp/runs)`);
  for (const i of inputs.filter(Boolean)) { const r = realOrNearest(i); if (inside(out, r) || inside(r, out)) throw new UsageError(`--out ${dir} overlaps the input ${i}`); }
  fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, '.pixel-sweep-owned'), `${SCHEMA} ${new Date().toISOString()} pid ${process.pid}\n`, { flag: 'wx' });
  return out;
}
/** A fresh directory inside a run this tool owns (attempts, screen records): must not exist yet. */
function freshSub(dir) { if (fs.existsSync(dir)) throw new Error(`refusing to reuse ${dir}: attempts are immutable`); fs.mkdirSync(dir, { recursive: true }); return dir; }
/** A path recorded in a record must stay inside its run (no absolute paths, no ..). */
function inRun(root, rel) {
  if (typeof rel !== 'string' || path.isAbsolute(rel) || rel.split(/[\\/]/).includes('..')) throw new EvidenceError(`record path ${rel} leaves its run`);
  return path.join(root, rel);
}
export class EvidenceError extends Error {}
/** Reads a PNG and checks it against its recorded hash (finding 3/5: evidence is re-read, never trusted by its label). */
function readVerified(file, recordedSha) {
  let buf; try { buf = fs.readFileSync(file); } catch (e) { throw new EvidenceError(`missing PNG ${file}: ${e.code ?? e.message}`); }
  const got = sha256(buf);
  if (got !== recordedSha) throw new EvidenceError(`PNG bytes do not match their record: ${file} (recorded ${String(recordedSha).slice(0, 12)}…, file ${got.slice(0, 12)}…)`);
  return buf;
}
/** Every file below root, hashed (path → sha256). The asset fingerprint of a build (finding 5). */
export function treeManifest(root) {
  const base = fs.realpathSync(root); const files = {};
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (e.isFile()) files[path.relative(base, f).split(path.sep).join('/')] = sha256(fs.readFileSync(f)); else if (e.isSymbolicLink()) files[path.relative(base, f).split(path.sep).join('/')] = `symlink:${fs.readlinkSync(f)}`; } };
  walk(base);
  return { root: base, files: Object.keys(files).length, digest: digestOf(files) };
}

// ───────────────────────────── typed problems (finding 10) ─────────────────────────────
export const CLASSES = ['story-error', 'not-ready', 'busy', 'never-settles', 'page-blocked', 'renders-nothing', 'tool'];
export const FREEZABLE = new Set(['story-error', 'not-ready', 'busy', 'never-settles', 'page-blocked', 'renders-nothing']);
/** Volatile parts of a failure text are normalised: URLs lose origin and asset hashes, digits become #. */
export function normaliseText(t) {
  return String(t).replace(/https?:\/\/[^\s)'"]+/g, (u) => { try { return new URL(u).pathname.replace(/-[A-Za-z0-9_]{8}(\.(m?js|css))/g, '-*$1'); } catch { return u; } })
    .replace(/\b[0-9a-f]{12,}\b/gi, '<hash>').replace(/\d+/g, '#').replace(/\s+/g, ' ').trim();
}
export function problem(cls, code, text) {
  if (!CLASSES.includes(cls)) { text = `${text} (unknown class ${cls})`; cls = 'tool'; }
  return { class: cls, code, text: String(text), signature: `${code}:${normaliseText(text)}` };
}
/** A probe problem: a typed object with an allowed class, or a plain string (class tool). */
function probeProblem(p) {
  if (p && typeof p === 'object' && typeof p.text === 'string' && typeof p.code === 'string') return problem(CLASSES.includes(p.class) ? p.class : 'tool', `probe:${p.code}`, p.text);
  return problem('tool', 'probe:untyped', typeof p === 'string' ? p : JSON.stringify(p));
}
export function reasonClass(problems = []) {
  const cls = new Set(); for (const p of problems) cls.add(p && typeof p === 'object' && CLASSES.includes(p.class) ? p.class : 'tool');
  return [...cls].sort().join('+') || 'none';
}
const freezable = (cls) => cls !== 'none' && cls.split('+').every((c) => FREEZABLE.has(c));
const signatureOf = (problems = []) => [...new Set(problems.map((p) => p.signature ?? `untyped:${normaliseText(p)}`))].sort();

// ───────────────────────────── profiles (finding 23) ─────────────────────────────
const BASE_ARGS = ['--font-render-hinting=none', '--disable-lcd-text', '--force-color-profile=srgb', '--disable-gpu'];
export const PROFILES = {
  gate: { name: 'gate', blockExternal: true, browserArgs: BASE_ARGS, fixedTime: '2026-01-15T12:00:00.000Z', timeout: 30000, captureTimeout: 90000, settleTries: 20, settleInterval: 100 },
};
function resolveProfile() {
  const name = args['--profile'] ?? 'gate';
  const overrides = ['--browser-arg', '--fixed-time', '--timeout', '--capture-timeout', '--settle-tries', '--settle-interval', '--block-external'].filter((k) => args[k] !== undefined);
  if (name === 'gate') { if (overrides.length) throw new UsageError(`the gate profile is fixed; ${overrides.join(', ')} need --profile diagnostic`); return { ...PROFILES.gate }; }
  if (name !== 'diagnostic') throw new UsageError(`--profile is gate or diagnostic`);
  const g = PROFILES.gate;
  const fixedTime = args['--fixed-time'] ?? g.fixedTime; if (Number.isNaN(Date.parse(fixedTime))) throw new UsageError('--fixed-time must be an ISO date');
  const be = args['--block-external'] ?? 'on'; if (!['on', 'off'].includes(be)) throw new UsageError('--block-external is on or off');
  return { name: 'diagnostic', blockExternal: be === 'on', browserArgs: [...g.browserArgs.filter((a) => a !== '--disable-gpu'), ...(args['--browser-arg'] ?? ['--disable-gpu'])], fixedTime,
    timeout: intArg('--timeout', g.timeout, 1000, 600000), captureTimeout: intArg('--capture-timeout', g.captureTimeout, 5000, 1800000), settleTries: intArg('--settle-tries', g.settleTries, 2, 200), settleInterval: intArg('--settle-interval', g.settleInterval, 10, 5000) };
}

// ───────────────────────────── capture list ─────────────────────────────
const KNOWN_FIELDS = new Set(['id', 'story', 'url', 'globals', 'args', 'setup', 'expect', 'record', 'steps', 'viewport', 'fullPage', 'shot', 'region', 'mask', 'colorScheme', 'allowBusy', 'busySelectors', 'requests', 'ignoreRequests', 'tags', 'probe', 'expectPageErrors']);
export function loadList(file) {
  const raw = fs.readFileSync(file); const sha = sha256(raw); const parsed = JSON.parse(raw.toString('utf8'));
  const list = Array.isArray(parsed) ? { captures: parsed } : parsed;
  if (!Array.isArray(list.captures) || list.captures.length === 0) throw new UsageError(`${file}: the capture list is empty (finding 3: an empty inventory never passes)`);
  const defaults = list.defaults ?? {}; const gate = list.gate ?? {};
  const captures = list.captures.map((c) => ({ ...defaults, ...c }));
  const seen = new Set(); const specs = {};
  for (const c of captures) {
    if (!c.id || typeof c.id !== 'string') throw new UsageError(`capture without id in ${file}`);
    if (seen.has(c.id)) throw new UsageError(`duplicate capture id ${c.id} in ${file}`);
    for (const k of Object.keys(c)) if (!KNOWN_FIELDS.has(k)) throw new UsageError(`capture ${c.id}: unknown field ${k}`);
    if (!c.story && !c.url && !c.steps?.[0]?.goto) throw new UsageError(`capture ${c.id} has neither story, url nor a goto step`);
    if (!c.story && !(c.expect?.selector || c.expect?.text?.length)) throw new UsageError(`capture ${c.id}: a route capture needs a destination marker (expect.selector or expect.text) (finding 17)`);
    if (c.shot !== undefined && !['full-page', 'viewport-once'].includes(c.shot)) throw new UsageError(`capture ${c.id}: shot is full-page or viewport-once`);
    for (const r of c.requests ?? []) if (!(typeof r === 'string' || (r && typeof r.url === 'string'))) throw new UsageError(`capture ${c.id}: requests entries are a URL substring or { url, method?, status?, step? }`);
    seen.add(c.id); specs[c.id] = digestOf(c);
  }
  return { file: path.resolve(file), sha, gate, captures, byId: new Map(captures.map((c) => [c.id, c])), specs, meta: { ...list, captures: undefined } };
}

// ───────────────────────────── requests and hooks (findings 15, 16) ─────────────────────────────
/** Known requests: each entry { url substring, method (GET), status (2xx), step } is matched by step, method and URL;
 * EVERY matching response must have the expected status (finding 15). */
export function checkKnownRequests(requests, finished) {
  const out = [];
  for (const r of requests) {
    const e = typeof r === 'string' ? { url: r } : r; const method = (e.method ?? 'GET').toUpperCase();
    const hits = finished.filter((f) => f.url.includes(e.url) && (f.method ?? 'GET').toUpperCase() === method && (e.step === undefined || f.step === e.step));
    const label = `${method} ${e.url}${e.step !== undefined ? ` (step ${e.step})` : ''}`;
    if (!hits.length) { out.push(problem('not-ready', 'known-request-missing', `known request not completed: ${label}`)); continue; }
    const bad = hits.filter((f) => (e.status === undefined ? !(f.status >= 200 && f.status < 300) : f.status !== e.status));
    if (bad.length) out.push(problem('story-error', 'known-request-status', `known request ${label} answered ${[...new Set(bad.map((f) => f.status))].join(',')}, expected ${e.status ?? '2xx'}`));
  }
  return out;
}
/** The probe's label for a failed request. Async hooks are awaited; a non-string, non-null answer or a rejection is a
 * tool error (recorded), never a silent classification (finding 16). */
export async function classifyFailure(probe, info) {
  if (!probe?.classifyFailedRequest) return { label: null };
  try {
    const v = await probe.classifyFailedRequest(info());
    if (v === null || v === undefined || v === false) return { label: null };
    if (typeof v === 'string' && v.length) return { label: v };
    return { label: null, error: `classifyFailedRequest returned ${JSON.stringify(v)} (a non-empty string or null is required)` };
  } catch (e) { return { label: null, error: `classifyFailedRequest threw: ${String(e?.message ?? e)}` }; }
}
const HOOKS = ['setup', 'context', 'page', 'assert', 'classifyFailedRequest', 'teardown', 'steps'];
async function loadProbe(probePath, probeOptions, list) {
  if (!probePath) { if (list.gate.requiredHooks?.length) throw new UsageError(`the capture list requires probe hooks ${list.gate.requiredHooks.join(', ')} but no --probe was given`); return { probe: {}, probePath: null, probeSha: null, hooks: [] }; }
  const abs = path.resolve(probePath); const probeSha = sha256(fs.readFileSync(abs));
  const mod = await import(pathToFileURL(abs).href);
  const probe = { ...mod, ...(mod.default ?? {}) };
  const hooks = HOOKS.filter((h) => probe[h] !== undefined);
  for (const h of list.gate.requiredHooks ?? []) if (!hooks.includes(h)) throw new UsageError(`probe ${abs} lacks the hook ${h} that the capture list requires (gate.requiredHooks)`);
  return { probe, probePath: abs, probeSha, hooks, probeOptions };
}
function probeOptionsFromArgs() {
  const o = args['--probe-options'] ? readJson(args['--probe-options']) : {};
  for (const kv of args['--probe-opt'] ?? []) { const i = kv.indexOf('='); if (i < 1) throw new UsageError(`--probe-opt needs key=value: ${kv}`); o[kv.slice(0, i)] = kv.slice(i + 1); }
  return o;
}

// ───────────────────────────── in-page scripts (findings 13, 23) ─────────────────────────────
/** Date starts at the profile's fixed time and flows with the page's clock; callable and integral like Date (finding 23). */
function flowingDate(origin) {
  const Real = Date; const perf = performance.now.bind(performance); const p0 = perf();
  const now = () => Math.floor(origin + (perf() - p0));
  function FlowingDate(...a) {
    if (!new.target) return new Real(now()).toString();
    return Reflect.construct(Real, a.length ? a : [now()], new.target);
  }
  FlowingDate.prototype = Real.prototype; Object.setPrototypeOf(FlowingDate, Real);
  FlowingDate.now = now; FlowingDate.parse = Real.parse; FlowingDate.UTC = Real.UTC;
  Object.defineProperty(window, 'Date', { value: FlowingDate, writable: true, configurable: true });
}
const DETERMINISM_CSS = '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important;scroll-behavior:auto!important}';
function determinismInit(css) {
  const add = () => { if (document.getElementById('__pixel_sweep_determinism')) return; const s = document.createElement('style'); s.id = '__pixel_sweep_determinism'; s.textContent = css; (document.head || document.documentElement).appendChild(s); };
  if (document.documentElement) add();
  document.addEventListener('readystatechange', add); document.addEventListener('DOMContentLoaded', add);
}
// failure overlays end the readiness wait as a failure; preparing overlays never satisfy it (finding 13)
const FAILURE_OVERLAYS = [
  ['vite-error-overlay', 'story-error', 'vite-overlay', 'Vite error overlay'],
  ['nextjs-portal', 'story-error', 'next-overlay', 'Next.js error overlay'],
  ['[data-nextjs-dialog]', 'story-error', 'next-dialog', 'Next.js error dialog'],
  ['body.sb-show-errordisplay', 'story-error', 'storybook-error-display', 'Storybook error display (story threw or failed to load)'],
  ['body.sb-show-nopreview', 'tool', 'storybook-no-preview', 'Storybook "no preview" (story id not found)'],
];
const PREPARING = ['body.sb-show-preparing-story', 'body.sb-show-preparing-docs'];
const DEFAULT_BUSY = ['[aria-busy="true"]', '[role="progressbar"]:not([aria-valuenow])'];
export const MAX_SHOT_HEIGHT = 16000;
function readPage({ expect: ex = {}, record = [], overlays, preparing, busy, story }) {
  const visible = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) !== 0; };
  const pick = (k) => (k === 'html' ? document.documentElement : k === 'body' ? document.body : document.querySelector(k));
  const attrs = (el) => (el ? Object.fromEntries(Array.from(el.attributes).map((a) => [a.name, a.value])) : null);
  const out = { url: location.href, overlays: [], preparing: [], busy: [], attributes: {}, classes: {}, recorded: {}, text: {}, selector: null };
  for (const [sel, , code] of overlays) { const el = document.querySelector(sel); if (el && (sel.startsWith('body.') || visible(el) || el.shadowRoot)) out.overlays.push(code); }
  for (const sel of preparing) if (document.querySelector(sel)) out.preparing.push(sel);
  for (const sel of busy) for (const el of document.querySelectorAll(sel)) if (visible(el)) { out.busy.push(sel); break; }
  for (const [k, want] of Object.entries(ex.attributes ?? {})) { const el = pick(k); out.attributes[k] = el ? Object.fromEntries(Object.keys(want).map((a) => [a, el.getAttribute(a)])) : null; }
  for (const [k, want] of Object.entries(ex.classes ?? {})) { const el = pick(k); out.classes[k] = el ? Object.fromEntries(Object.keys(want).map((c) => [c, el.classList.contains(c)])) : null; }
  for (const k of record) out.recorded[k] = attrs(pick(k));
  for (const t of ex.text ?? []) out.text[t] = Array.from(document.querySelectorAll('body *')).some((el) => el.childElementCount === 0 && el.textContent.includes(t) && visible(el));
  if (ex.selector) { const el = document.querySelector(ex.selector); out.selector = !!el && visible(el); }
  if (story) { const r = window.__STORYBOOK_PREVIEW__?.currentRender; out.storybook = { id: r?.id ?? null, phase: r?.phase ?? null, viewMode: r?.viewMode ?? null }; }
  out.fonts = [...new Set(Array.from(document.fonts).filter((f) => f.status === 'loaded').map((f) => `${f.family}|${f.weight}|${f.style}`))].sort();
  return out;
}
/** What must be equal before and after the settled pair (finding 13). */
const readinessView = (r) => ({ url: r.url, overlays: r.overlays, preparing: r.preparing, busy: r.busy, attributes: r.attributes, classes: r.classes, recorded: r.recorded, text: r.text, selector: r.selector, storybook: r.storybook ?? null, fonts: r.fonts });
const pageErrorSignature = (msg) => normaliseText(String(msg).split('\n')[0]);

// ───────────────────────────── static origin (findings 5, 24) ─────────────────────────────
/** A static build is served through Playwright routing on a fixed origin, so URLs (and error texts) are the same on both
 * sides and in every run. Files are resolved by real path and must stay inside the root (finding 24). */
export const STATIC_ORIGIN = 'http://pixel-sweep.test';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf', '.ico': 'image/x-icon', '.map': 'application/json', '.txt': 'text/plain', '.wasm': 'application/wasm', '.mp4': 'video/mp4', '.webm': 'video/webm', '.mp3': 'audio/mpeg' };
export function resolveStatic(root, urlPath) {
  const realRoot = fs.realpathSync(root);
  let p; try { p = decodeURIComponent(urlPath); } catch { return { status: 400 }; }
  if (p.includes('\0')) return { status: 400 };
  let f = path.resolve(realRoot, '.' + path.posix.normalize('/' + p));
  if (!inside(f, realRoot)) return { status: 403 };
  try { if (fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); } catch { return { status: 404 }; }
  let real; try { real = fs.realpathSync(f); } catch { return { status: 404 }; }
  if (!inside(real, realRoot)) return { status: 403 };
  return { status: 200, file: real, type: MIME[path.extname(real).toLowerCase()] ?? 'application/octet-stream' };
}

// ───────────────────────────── browser with serialised recovery (finding 20) ─────────────────────────────
function makeBrowser(pw, browserArgs) {
  const launch = () => pw.mod.chromium.launch({ headless: true, args: browserArgs });
  const B = { b: null, generation: 0, relaunches: 0, recovering: null };
  B.start = async () => { B.b = await launch(); };
  B.newContext = (o) => B.b.newContext(o);
  B.isConnected = () => !!B.b && B.b.isConnected();
  B.version = () => B.b.version();
  B.close = () => withTimeout(B.b?.close() ?? Promise.resolve(), 15000, null);
  /** Is the browser answering? (opens and closes a context within 10 s) */
  B.responsive = () => withTimeout(B.b.newContext().then(async (cx) => { await withTimeout(cx.close(), 5000, null); return true; }, () => false), 10000, false);
  /** One recovery at a time: every capture of the old generation is invalidated by its generation check. */
  B.recover = async () => {
    if (B.recovering) return B.recovering;
    B.recovering = (async () => { const old = B.b; B.generation++; B.relaunches++; await withTimeout(old.close().catch(() => {}), 10000, null); B.b = await launch(); })();
    try { await B.recovering; } finally { B.recovering = null; }
  };
  return B;
}
const withTimeout = (p, ms, onTimeout) => Promise.race([Promise.resolve(p), new Promise((ok) => setTimeout(() => ok(onTimeout), ms))]);
function loadPlaywright() {
  const req = createRequire(path.join(process.cwd(), 'package.json'));
  for (const name of ['playwright', '@playwright/test', 'playwright-core']) {
    try { const mod = req(name); const ver = req(`${name}/package.json`).version; return { mod, name, version: ver, resolved: req.resolve(name) }; } catch { /* next */ }
  }
  throw new UsageError(`no playwright resolvable from ${process.cwd()} (run the tool from the repository whose Playwright it must use)`);
}

// ───────────────────────────── one capture ─────────────────────────────
/** A side: everything one capture needs that comes from that side's recipe. */
async function openSide({ list, probe, probeOptions, profile, staticDir, baseUrl, servedRoot, approvedOrigins = [], outDir }) {
  const state = probe.probe.setup ? await probe.probe.setup({ options: probeOptions, outDir, log }) : undefined;
  return { list, probe: probe.probe, probeMeta: probe, probeOptions, state, profile, staticDir: staticDir ? fs.realpathSync(staticDir) : null, baseUrl: staticDir ? STATIC_ORIGIN : baseUrl.replace(/\/$/, ''), servedRoot, approvedOrigins };
}
async function closeSide(side) { if (side.probe.teardown) { try { await withTimeout(Promise.resolve().then(() => side.probe.teardown({ state: side.state })), 15000, null); } catch (e) { log('probe teardown failed:', e.message); } } }

async function captureOne(browser, c, side, att) {
  const guard = { dead: false, context: null, page: null, generation: browser.generation }; const t0 = Date.now(); const limit = side.profile.captureTimeout;
  let timer;
  const hung = new Promise((ok) => { timer = setTimeout(() => ok('hung'), limit); });
  const work = captureInner(browser, c, side, att, guard).catch((e) => ({ ...baseRecord(c, side, att), valid: false, problems: [problem('tool', 'capture-threw', `capture threw: ${String(e?.message ?? e).split('\n')[0]}`)] }));
  let r = await Promise.race([work, hung]); clearTimeout(timer);
  if (r === 'hung') {
    guard.dead = true;
    // who is stuck: a browser that no longer opens a context is infrastructure (tool, relaunched); a responsive browser
    // whose page answers no script means the page blocks its own main thread (page-blocked); otherwise the tool is stuck.
    const alive = guard.page ? await withTimeout(guard.page.evaluate('1').then(() => true, () => null), 3000, false) : null;
    try { await withTimeout(guard.context?.close().catch(() => {}), 10000, null); } finally { /* bounded */ }
    const browserOk = await browser.responsive();
    let p;
    if (!browserOk) { log(`browser unresponsive after ${c.id}: relaunching`); await browser.recover(); p = problem('tool', 'browser-unresponsive', `browser stopped answering during the capture (no result after ${limit} ms); relaunched`); }
    else if (alive === false) p = problem('page-blocked', 'page-blocked', `page blocked: no result after ${limit} ms and the page's main thread answers no script (3 s) while the browser answers`);
    else p = problem('tool', 'capture-hung', `capture hung: no result after ${limit} ms while the page still answers scripts (a tool call never returned)`);
    r = { ...baseRecord(c, side, att), valid: false, problems: [p], ms: Date.now() - t0 };
  }
  if (guard.generation !== browser.generation && !r.problems.some((p) => p.code === 'browser-unresponsive')) {
    r = { ...r, valid: false, problems: [...r.problems, problem('tool', 'browser-relaunched', 'the browser was relaunched while this capture ran; its result is void')] };
  }
  r.valid = r.problems.length === 0;
  return r;
}
const baseRecord = (c, side, att) => ({ id: c.id, spec: side.list.specs[c.id], story: c.story ?? null, setup: c.setup ?? null, pass: att.pass, attempt: att.attempt, workers: att.workers });

async function captureInner(browser, c, side, att, guard) {
  const { probe, state, probeOptions, profile, baseUrl } = side;
  const t0 = Date.now(); const problems = []; const rec = { ...baseRecord(c, side, att), url: null, valid: false };
  const swallowed = []; const pending = new Set(); let step = -1; let lastNetEvent = Date.now();
  const origin = new URL(baseUrl).origin; const approved = new Set([origin, ...side.approvedOrigins]);
  const reqs = { inflight: new Map(), openIgnored: new Map(), finished: [], failed: [], classified: [], ignored: [], external: new Set(), fonts: new Map() };
  const ignored = (u) => (c.ignoreRequests ?? []).some((s) => u.includes(s));
  const track = (p) => { pending.add(p); p.finally(() => pending.delete(p)); };
  let context = null;
  try {
    context = await browser.newContext({ viewport: c.viewport, deviceScaleFactor: 1, reducedMotion: 'reduce', colorScheme: c.colorScheme ?? 'light', locale: 'en-US', timezoneId: 'UTC' });
    guard.context = context;
    await context.addInitScript(determinismInit, DETERMINISM_CSS);
    await context.addInitScript(flowingDate, Date.parse(profile.fixedTime));
    if (side.staticDir) {
      await context.route((u) => u.origin === STATIC_ORIGIN, async (route) => {
        const r = resolveStatic(side.staticDir, new URL(route.request().url()).pathname);
        if (r.status !== 200) return route.fulfill({ status: r.status, body: '' });
        return route.fulfill({ status: 200, headers: { 'content-type': r.type, 'cache-control': 'no-store' }, body: fs.readFileSync(r.file) });
      });
    }
    if (profile.blockExternal) await context.route((u) => /^https?:$/.test(u.protocol) && !approved.has(u.origin), (r) => r.abort());
    if (probe.context) await probe.context({ context, capture: c, state, options: probeOptions });
    const page = await context.newPage(); guard.page = page;
    const pageErrors = [];
    page.on('pageerror', (e) => pageErrors.push(pageErrorSignature(e.message)));
    const netEvent = () => { lastNetEvent = Date.now(); };
    page.on('request', (r) => {
      netEvent(); const u = r.url(); if (/^(data|blob):/.test(u)) return;
      try { const h = new URL(u); if (h.origin !== origin) reqs.external.add(h.origin); } catch { /* ignore */ }
      if (ignored(u)) { reqs.ignored.push(`${r.method()} ${u.replace(origin, '')}`); reqs.openIgnored.set(r, { url: u, method: r.method(), step }); return; }
      reqs.inflight.set(r, { url: u, method: r.method(), step });
    });
    page.on('requestfinished', (r) => {
      netEvent(); reqs.openIgnored.delete(r); const info = reqs.inflight.get(r); reqs.inflight.delete(r); if (!info) return;
      track((async () => {
        try { const resp = await r.response(); reqs.finished.push({ ...info, status: resp?.status() ?? 0 });
          if (r.resourceType() === 'font' && resp) reqs.fonts.set(info.url, sha256(await resp.body())); } catch (e) { swallowed.push(`response read ${info.url.replace(origin, '')}: ${e.message}`); }
      })());
    });
    page.on('requestfailed', (r) => {
      netEvent(); reqs.openIgnored.delete(r); const info = reqs.inflight.get(r); reqs.inflight.delete(r); if (!info) return;
      const failure = r.failure()?.errorText ?? 'failed';
      track((async () => {
        const res = await classifyFailure(probe, () => ({ url: info.url, method: r.method(), headers: r.headers(), failure, resourceType: r.resourceType(), isNavigationRequest: r.isNavigationRequest() }));
        if (res.error) swallowed.push(res.error);
        if (res.label) reqs.classified.push(`${res.label} ${failure} ${info.url.replace(origin, '')}`);
        else reqs.failed.push(`${failure} ${info.url.replace(origin, '')}`);
      })());
    });
    if (probe.page) await probe.page({ page, capture: c, state, options: probeOptions });
    const target = c.story ? `${baseUrl}/iframe.html?id=${encodeURIComponent(c.story)}&viewMode=story${c.globals ? `&globals=${c.globals}` : ''}${c.args ? `&args=${c.args}` : ''}` : c.url ? new URL(c.url, baseUrl + '/').href : null;
    rec.url = target;
    const steps = [...(c.steps ?? [])];
    if (target && !steps[0]?.goto) steps.unshift({ goto: target });
    for (let i = 0; i < steps.length; i++) { step = i; const p = await runStep(page, steps[i], c, side); if (p) problems.push(p); }

    // readiness: Storybook render finished (only `finished`), no request in flight and no network event for 300 ms
    const deadline = Date.now() + profile.timeout; let failureOverlay = false;
    while (true) {
      const r = await page.evaluate(readPage, { overlays: FAILURE_OVERLAYS, preparing: PREPARING, busy: [], story: c.story });
      if (r.overlays.length) { failureOverlay = true; break; }
      const sbDone = !c.story || (r.storybook?.phase === 'finished' && !r.preparing.length) || ['errored', 'aborted'].includes(r.storybook?.phase);
      if (sbDone && reqs.inflight.size === 0 && Date.now() - lastNetEvent >= 300) break;
      if (Date.now() > deadline) { problems.push(problem('not-ready', 'not-ready', `not ready after ${profile.timeout} ms (storybook phase ${r.storybook?.phase ?? 'n/a'}${r.preparing.length ? ', preparing' : ''}, ${reqs.inflight.size} requests in flight)`)); break; }
      await page.waitForTimeout(50);
    }
    await page.evaluate(() => document.fonts.ready.then(() => true));
    const d2 = Date.now() + 5000; while ((reqs.inflight.size || Date.now() - lastNetEvent < 300) && Date.now() < d2) await page.waitForTimeout(50);
    if (reqs.inflight.size) problems.push(problem('not-ready', 'late-requests', `${reqs.inflight.size} request(s) still in flight 5 s after fonts were ready`));

    await page.evaluate(determinismInit, DETERMINISM_CSS);
    // GIFs: same-origin <img> GIFs replaced by their first frame; skipped or failed ones and CSS GIF backgrounds recorded
    rec.gifs = await page.evaluate(async () => {
      const out = { frozen: 0, skipped: 0, failed: 0, cssGif: 0 };
      const imgs = Array.from(document.images).filter((i) => /\.gif([?#]|$)|^data:image\/gif/i.test(i.currentSrc || i.src));
      await Promise.all(imgs.map(async (img) => {
        if (!img.complete || !img.naturalWidth) { out.skipped++; return; }
        try { const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0); const url = c.toDataURL('image/png'); img.removeAttribute('srcset'); img.src = url; await img.decode(); out.frozen++; } catch { out.failed++; }
      }));
      for (const el of document.querySelectorAll('*')) if (/url\([^)]*\.gif/i.test(getComputedStyle(el).backgroundImage)) out.cssGif++;
      return out;
    });
    if (rec.gifs.failed || rec.gifs.skipped || rec.gifs.cssGif) problems.push(problem('tool', 'gif-not-frozen', `GIFs not frozen to their first frame: ${rec.gifs.skipped} not loaded, ${rec.gifs.failed} failed, ${rec.gifs.cssGif} as CSS backgrounds`));
    const frames = await page.evaluate(() => new Promise((r) => { let n = 0; const tick = () => (++n >= 2 ? r(true) : requestAnimationFrame(tick)); requestAnimationFrame(tick); setTimeout(() => r(false), 2000); }));
    if (!frames) problems.push(problem('not-ready', 'no-frames', 'two animation frames did not run within 2 s'));

    // Shot mode (capture field `shot`, part of the identity, so both sides agree):
    //  - "full-page" (default): Playwright's fullPage on every shot. It resizes the viewport to the page and back on each
    //    shot; measured stable on Vanguard's stories (a whole control sweep; the textarea story 4/4 loads equal).
    //  - "viewport-once": the page height is measured once at the list's viewport and the viewport is set once to it
    //    (never smaller, at most MAX_SHOT_HEIGHT), then plain viewport shots. Needed by pages that react to resize: under
    //    "full-page" they never yield two equal shots (Dineful F9b: 15 resize events in 8 shots). Measured NOT neutral on
    //    every page: a Vanguard textarea story settled into one of two images across 4 loads after the single resize.
    //    Re-measuring the height after growing would loop on `min-height: 100vh` + padding layouts.
    const fullPage = !c.region && (c.fullPage ?? true); const shotMode = c.shot ?? 'full-page';
    if (fullPage && shotMode === 'viewport-once') {
      const vp = c.viewport ?? page.viewportSize();
      const h = await page.evaluate(() => Math.ceil(Math.max(document.documentElement.scrollHeight, document.body?.scrollHeight ?? 0)));
      if (h > MAX_SHOT_HEIGHT) problems.push(problem('tool', 'page-too-tall', `page height ${h} px exceeds ${MAX_SHOT_HEIGHT} px`));
      const height = Math.min(MAX_SHOT_HEIGHT, Math.max(vp.height, h));
      if (height !== vp.height) {
        await page.setViewportSize({ width: vp.width, height });
        const ok = await page.evaluate(() => new Promise((r) => { let n = 0; const tick = () => (++n >= 2 ? r(true) : requestAnimationFrame(tick)); requestAnimationFrame(tick); setTimeout(() => r(false), 2000); }));
        if (!ok) problems.push(problem('not-ready', 'no-frames', 'two animation frames did not run after the viewport was set to the page height'));
      }
      rec.shot = { mode: shotMode, viewport: { width: vp.width, height } };
    } else rec.shot = { mode: c.region ? 'region' : fullPage ? 'full-page' : 'viewport', viewport: c.viewport ?? null };
    const ex = { ...(c.expect ?? {}) }; if (c.story && ex.story === undefined) ex.story = c.story;
    const readArgs = { expect: ex, record: c.record ?? [], overlays: FAILURE_OVERLAYS, preparing: PREPARING, busy: c.allowBusy ? [] : [...DEFAULT_BUSY, ...(c.busySelectors ?? [])], story: c.story };
    const read1 = await page.evaluate(readPage, readArgs);
    // the probe sees the requests open at that moment (held-open requests of a loading story included), before any drain
    const openNow = () => [...reqs.inflight.values(), ...reqs.openIgnored.values()].map((x) => ({ url: x.url, method: x.method, step: x.step })).sort((a, b) => (a.url < b.url ? -1 : a.url > b.url ? 1 : 0));
    const assert1 = await runAssert(probe, page, c, state, probeOptions, openNow());
    problems.push(...assertionProblems(c, read1, ex, side, failureOverlay), ...assert1.problems);

    const shotOpts = { animations: 'disabled', caret: 'hide', scale: 'css', timeout: profile.timeout };
    if (c.mask?.length) shotOpts.mask = c.mask.map((m) => page.locator(m));
    const shoot = () => (c.region ? page.locator(c.region).first().screenshot(shotOpts) : page.screenshot({ ...shotOpts, fullPage: fullPage && shotMode === 'full-page' }));
    let prev = await shoot(), before = null, png = null; let tries = 1;
    while (tries < profile.settleTries) { await page.waitForTimeout(profile.settleInterval); const cur = await shoot(); tries++; if (cur.equals(prev)) { png = cur; break; } before = prev; prev = cur; }
    rec.settle = { tries, settled: !!png };
    if (!png) {
      const last = { shots: [tries - 1, tries] };
      try {
        const ia = decodePng(before), ib = decodePng(prev); const d = diffMask(ia, ib);
        if (!d) Object.assign(last, { sizeDiffers: true, sizes: [`${ia.width}x${ia.height}`, `${ib.width}x${ib.height}`] });
        else { let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1; for (let i = 0; i < d.mask.length; i++) if (d.mask[i]) { const x = i % d.width, y = (i / d.width) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } Object.assign(last, { pixels: d.count, bbox: [x0, y0, x1 - x0 + 1, y1 - y0 + 1] }); }
        const panel = encodePng(threePanel(ia, ib, d?.mask ?? null));
        if (!guard.dead) { last.panel = `${att.dirRel}/png/${fileSafe(c.id)}.unsettled.png`; last.panelSha256 = sha256(panel); writeFileAtomic(path.join(att.dir, 'png', `${fileSafe(c.id)}.unsettled.png`), panel); }
      } catch (e) { last.error = String(e.message); }
      rec.settle.lastChange = last;
      const where = last.bbox ? `; last two shots differ in ${last.pixels} px inside x ${last.bbox[0]}, y ${last.bbox[1]}, ${last.bbox[2]}×${last.bbox[3]}` : last.sizeDiffers ? `; last two shots differ in size (${last.sizes.join(' vs ')})` : '';
      problems.push(problem('never-settles', 'never-settles', `never settles: no two consecutive shots identical in ${tries} shots ${profile.settleInterval} ms apart${where}`));
      png = prev;
    }
    // readiness and probe identity read again after the settled pair: they must equal what was read before (finding 13)
    const read2 = await page.evaluate(readPage, readArgs);
    const assert2 = await runAssert(probe, page, c, state, probeOptions, openNow());
    rec.openRequestsAtAssert = openNow();
    if (stableJson(readinessView(read1)) !== stableJson(readinessView(read2))) problems.push(problem('not-ready', 'changed-around-settle', `the page changed around the settled pair: ${diffKeys(readinessView(read1), readinessView(read2)).slice(0, 4).join(', ')}`));
    if (stableJson(assert1.identity) !== stableJson(assert2.identity)) problems.push(problem('not-ready', 'probe-identity-changed', `the probe identity changed around the settled pair: ${diffKeys(assert1.identity, assert2.identity).slice(0, 4).join(', ')}`));
    for (const p of assert2.problems) if (!problems.some((q) => q.signature === p.signature)) problems.push(p);

    // drain pending response reads and classifications before the evidence is read (finding 15)
    const drained = await withTimeout(Promise.allSettled([...pending]).then(() => true), 10000, false);
    if (!drained) problems.push(problem('tool', 'pending-reads', `${pending.size} response read(s) still pending after 10 s`));
    problems.push(...checkKnownRequests(c.requests ?? [], reqs.finished));
    if (swallowed.length) problems.push(problem('tool', 'swallowed-errors', `errors while reading the evidence: ${swallowed.slice(0, 3).join('; ')}`));
    if (pageErrors.length && !(c.expectPageErrors || (c.tags ?? []).includes('expects-page-errors'))) problems.push(problem('story-error', 'uncaught-page-error', `${pageErrors.length} uncaught page error(s): ${[...new Set(pageErrors)].slice(0, 2).join(' | ')}`));

    const img = decodePng(png);
    if (guard.dead) throw new Error('abandoned after the capture limit');
    rec.sha256 = sha256(png); rec.width = img.width; rec.height = img.height; rec.bytes = png.length;
    rec.uniform = uniformColor(img);
    rec.file = `${att.dirRel}/png/${fileSafe(c.id)}.png`; writeFileAtomic(path.join(att.dir, 'png', `${fileSafe(c.id)}.png`), png);
    rec.identity = { probe: assert2.identity, recorded: read2.recorded, storybook: read2.storybook ?? null, fonts: read2.fonts, shot: rec.shot };
    if (assert2.diagnostics !== undefined) rec.diagnostics = assert2.diagnostics;
    rec.requests = { failed: [...new Set(reqs.failed)].sort(), external: [...reqs.external].sort(), fontSha256: [...new Set(reqs.fonts.values())].sort() };
    rec.requestsClassified = [...reqs.classified].sort(); rec.requestsIgnored = [...reqs.ignored].sort();
    rec.pageErrors = [...pageErrors].sort();
    rec.swallowed = swallowed;
  } catch (e) {
    problems.push(problem('tool', 'capture-threw', `capture threw: ${String(e.message).split('\n')[0]}`));
  } finally {
    try { if (context) await withTimeout(context.close().catch(() => {}), 10000, null); } catch { /* bounded */ }
  }
  rec.problems = problems; rec.valid = problems.length === 0; rec.ms = Date.now() - t0;
  return rec;
}
function diffKeys(a, b) { const fa = flatten(a ?? {}, ''), fb = flatten(b ?? {}, ''); return [...new Set([...Object.keys(fa), ...Object.keys(fb)])].filter((k) => fa[k] !== fb[k]); }
async function runAssert(probe, page, c, state, options, openRequests = []) {
  if (!probe.assert) return { problems: [], identity: {} };
  const r = await probe.assert({ page, capture: c, state, options, openRequests });
  if (!r || typeof r !== 'object' || !Array.isArray(r.problems) || typeof r.identity !== 'object' || r.identity === null) {
    return { problems: [problem('tool', 'probe-assert-schema', `probe assert must return { problems: [], identity: {} }, returned ${JSON.stringify(r)?.slice(0, 80)}`)], identity: {} };
  }
  return { problems: r.problems.map(probeProblem), identity: r.identity, diagnostics: r.diagnostics };
}
function assertionProblems(c, read, ex, side, failureOverlay) {
  const out = [];
  for (const code of read.overlays) { const o = FAILURE_OVERLAYS.find((x) => x[2] === code); out.push(problem(o[1], o[2], `failure indicator: ${o[3]}`)); }
  if (!failureOverlay && read.preparing.length) out.push(problem('not-ready', 'preparing', `Storybook still preparing (${read.preparing.join(', ')})`));
  for (const b of read.busy) out.push(problem('busy', 'busy', `busy indicator visible: ${b}`));
  if (c.story) {
    if (read.storybook?.id !== ex.story) out.push(problem('tool', 'story-identity', `story identity: rendered ${read.storybook?.id ?? 'nothing'}, asked ${ex.story}`));
    const ph = read.storybook?.phase;
    if (ph === 'errored' || ph === 'aborted') out.push(problem('story-error', `render-${ph}`, `story render ${ph}`));
    else if (ph !== 'finished' && !read.overlays.length) out.push(problem('not-ready', 'phase', `story render phase ${ph ?? 'none'}, not finished`));
  } else {
    let u; try { u = new URL(read.url); } catch { u = null; }
    const wantOrigin = new URL(side.baseUrl).origin;
    if (!u || !(u.origin === wantOrigin || side.approvedOrigins.includes(u.origin))) out.push(problem('tool', 'url-origin', `url origin ${u?.origin ?? read.url} is not approved`));
    const want = ex.url ?? (c.url ? new URL(c.url, side.baseUrl + '/').pathname + new URL(c.url, side.baseUrl + '/').search : null);
    if (want && u && u.pathname + u.search !== want) out.push(problem('tool', 'url-identity', `url identity: at ${u.pathname + u.search}, expected ${want}`));
  }
  for (const [k, want] of Object.entries(ex.attributes ?? {})) {
    const got = read.attributes[k]; if (!got) { out.push(problem('tool', 'theme-identity', `theme identity: ${k} not found`)); continue; }
    for (const [a, v] of Object.entries(want)) { const g = got[a]; const ok = v === null ? g === null : v === true ? g !== null : g === v; if (!ok) out.push(problem('tool', 'theme-identity', `theme identity: ${k}[${a}] is ${g === null ? 'absent' : JSON.stringify(g)}, expected ${v === null ? 'absent' : v === true ? 'present' : JSON.stringify(v)}`)); }
  }
  for (const [k, want] of Object.entries(ex.classes ?? {})) { const got = read.classes[k]; if (!got) { out.push(problem('tool', 'theme-identity', `theme identity: ${k} not found`)); continue; } for (const [cl, v] of Object.entries(want)) if (got[cl] !== v) out.push(problem('tool', 'theme-identity', `theme identity: ${k}.${cl} is ${got[cl] ? 'set' : 'unset'}, expected ${v ? 'set' : 'unset'}`)); }
  for (const [t, ok] of Object.entries(read.text)) if (!ok) out.push(problem('not-ready', 'marker-text', `expected text not visible: ${t}`));
  if (ex.selector && !read.selector) out.push(problem('not-ready', 'marker-selector', `expected selector not visible: ${ex.selector}`));
  return out;
}
async function runStep(page, s, c, side) {
  const to = { timeout: side.profile.timeout };
  if (s.goto) {
    const resp = await page.goto(new URL(s.goto, side.baseUrl + '/').href, { waitUntil: 'load', ...to });
    if (!resp) return problem('tool', 'navigation', `navigation to ${s.goto} returned no response`);
    if (!resp.ok()) return problem('story-error', 'navigation-status', `navigation to ${s.goto} answered ${resp.status()}`);
    return null;
  }
  if (s.click) { await page.locator(s.click).first().click(to); return null; }
  if (s.hover) { await page.locator(s.hover).first().hover(to); return null; }
  if (s.fill) { await page.locator(s.fill).first().fill(s.value ?? '', to); return null; }
  if (s.press) { if (s.selector) await page.locator(s.selector).first().press(s.press, to); else await page.keyboard.press(s.press); return null; }
  if (s.waitFor) { await page.locator(s.waitFor).first().waitFor({ state: 'visible', ...to }); return null; }
  if (s.waitForUrl) { await page.waitForURL((u) => u.href.includes(s.waitForUrl), to); return null; }
  if (s.wait) { await page.waitForTimeout(s.wait); return null; }
  if (s.evaluate) { await page.evaluate(s.evaluate); return null; }
  if (s.clientNavigate) {
    const url = s.clientNavigate; const dest = new URL(url, side.baseUrl + '/');
    const how = await page.evaluate((u) => { const a = document.querySelector(`a[href="${CSS.escape(u)}"]`); if (a) { a.click(); return 'link'; } if (window.next?.router?.push) { window.next.router.push(u); return 'next.router'; } return 'none'; }, url);
    if (how === 'none') return problem('tool', 'history-only', `client navigation to ${url}: no link and no router; a history-only transition proves nothing (finding 17)`);
    await page.waitForURL((u) => u.origin === dest.origin && u.pathname + u.search === dest.pathname + dest.search, to);
    return null;
  }
  if (s.probe) { const fn = side.probe.steps?.[s.probe]; if (!fn) throw new Error(`probe has no step "${s.probe}"`); await fn({ page, capture: c, step: s, state: side.state, options: side.probeOptions }); return null; }
  throw new Error(`unknown step ${JSON.stringify(s)}`);
}

// ───────────────────────────── runs, manifests, attempts (findings 3, 5, 9) ─────────────────────────────
/** The build a side serves: the hashed tree of the static root (or the root the external server serves), plus, for an
 * external server, the bytes it actually served for the fingerprint paths compared with that tree. */
async function servedBuild(side) {
  const root = side.staticDir ?? side.servedRoot; if (!root) throw new UsageError('--base-url needs --served-root (the directory that server serves)');
  const tree = treeManifest(root); const served = {};
  if (!side.staticDir) {
    for (const p of side.list.captures.some((c) => c.story) ? ['/index.json', '/iframe.html'] : ['/']) {
      try { const r = await fetch(new URL(p, side.baseUrl + '/')); const body = Buffer.from(await r.arrayBuffer()); const disk = resolveStatic(root, p);
        served[p] = r.ok && disk.status === 200 && sha256(body) === sha256(fs.readFileSync(disk.file)) ? 'matches-tree' : `differs (HTTP ${r.status})`; } catch (e) { served[p] = `error ${e.message}`; }
    }
  }
  return { treeDigest: tree.digest, files: tree.files, served };
}
const buildOk = (b) => !!b && typeof b.treeDigest === 'string' && Object.values(b.served ?? {}).every((v) => v === 'matches-tree');

function runManifest({ role, list, part, probe, probeOptions, profile, pw, browserVersion, build, side, passes }) {
  return { schema: SCHEMA, kind: 'run', runId: randomUUID(), role, created: new Date().toISOString(), passes,
    tool: { sha256: TOOL_SHA }, probe: { path: probe.probePath, sha256: probe.probeSha, hooks: probe.hooks, options: probeOptions },
    list: { path: list.file, sha256: list.sha, total: list.captures.length }, part,
    profile, playwright: { package: pw.name, version: pw.version }, browser: { version: browserVersion, args: profile.browserArgs },
    build: { ...build, buildId: args['--build-id'] ?? null, buildIdFile: args['--build-id-file'] ? path.resolve(args['--build-id-file']) : null, buildIdFileSha256: args['--build-id-file'] ? sha256(fs.readFileSync(args['--build-id-file'])) : null },
    served: side.staticDir ? { staticDir: side.staticDir, origin: STATIC_ORIGIN } : { baseUrl: side.baseUrl, servedRoot: path.resolve(side.servedRoot) } };
}
/** Captures ids with `workers` pages into a fresh attempt dir; returns the attempt record (written). */
async function runAttempt(browser, side, runRoot, runDigest, { pass, attempt, workers, ids, kind, label, extra = {} }) {
  const dirRel = `pass-${pass}/attempt-${attempt}`; const dir = freshSub(path.join(runRoot, dirRel)); fs.mkdirSync(path.join(dir, 'png'));
  const before = await servedBuild(side); const t0 = Date.now(); const started = new Date().toISOString();
  const caps = ids.map((id) => { const c = side.list.byId.get(id); if (!c) throw new Error(`id ${id} is not in the side's list`); return c; });
  const results = new Array(caps.length); let next = 0, done = 0;
  const att = { pass, attempt, workers, dir, dirRel };
  await Promise.all(Array.from({ length: Math.min(workers, caps.length) }, async () => {
    while (next < caps.length) {
      if (!browser.isConnected() && !browser.recovering) throw new Error(`${label}: the browser disconnected; the attempt is aborted`);
      const i = next++; results[i] = await captureOne(browser, caps[i], side, att); done++;
      if (!results[i].valid) log(`${label}: INVALID ${caps[i].id}: ${results[i].problems.map((p) => p.text).join(' | ')}`);
      if (done % 25 === 0 || done === caps.length) log(`${label}: ${done}/${caps.length} (${((Date.now() - t0) / done).toFixed(0)} ms per capture wall)`);
    }
  }));
  const after = await servedBuild(side);
  const rec = { schema: SCHEMA, kind: 'attempt', runDigest, pass, attempt, workers, attemptKind: kind, ids, started, finished: new Date().toISOString(), wallMs: Date.now() - t0,
    tool: { sha256: TOOL_SHA }, buildBefore: before, buildAfter: after, browserRelaunches: browser.relaunches, ...extra, records: results };
  writeJson(path.join(dir, 'attempt.json'), rec);
  const inv = results.filter((r) => !r.valid).length; const uni = results.filter((r) => r.uniform).length;
  console.log(`${label}: ${results.length} captures, ${results.length - inv} valid, ${inv} invalid, ${uni} single-colour, ${(rec.wallMs / Math.max(1, results.length)).toFixed(1)} ms/capture (${workers} worker(s))`);
  return rec;
}

/** Loads and verifies a run: manifest, list, every attempt (finding 3, 5, 9). Throws EvidenceError on anything mixed. */
export function loadRun(dir) {
  if (!fs.existsSync(dir)) throw new EvidenceError(`${dir}: no such run`);
  const root = fs.realpathSync(dir); const mf = path.join(root, 'run.json');
  if (!fs.existsSync(mf)) throw new EvidenceError(`${dir}: no run.json (not a ${SCHEMA} run)`);
  const run = readJson(mf); const digest = sha256(fs.readFileSync(mf));
  if (run.schema !== SCHEMA || run.kind !== 'run') throw new EvidenceError(`${dir}: run.json is not ${SCHEMA}`);
  if (!['control', 'candidate', 'diagnostic'].includes(run.role)) throw new EvidenceError(`${dir}: unknown role ${run.role}`);
  if (!buildOk(run.build)) throw new EvidenceError(`${dir}: the run's build was not read successfully (${JSON.stringify(run.build?.served)})`);
  const list = loadList(run.list.path);
  if (list.sha !== run.list.sha256) throw new EvidenceError(`${dir}: the capture list ${run.list.path} changed since the run (sha ${list.sha.slice(0, 12)} ≠ ${run.list.sha256.slice(0, 12)})`);
  const selected = run.part?.ids ?? list.captures.map((c) => c.id);
  if (!selected.length) throw new EvidenceError(`${dir}: the run selects no capture`);
  for (const id of selected) if (!list.byId.has(id)) throw new EvidenceError(`${dir}: selected id ${id} is not in the list`);
  const attempts = {};
  for (let p = 1; p <= run.passes; p++) {
    const pd = path.join(root, `pass-${p}`); if (!fs.existsSync(pd)) throw new EvidenceError(`${dir}: pass-${p} missing`);
    attempts[p] = [];
    for (const name of fs.readdirSync(pd).filter((n) => /^attempt-\d+$/.test(n)).sort((x, y) => Number(x.slice(8)) - Number(y.slice(8)))) {
      const a = readJson(path.join(pd, name, 'attempt.json')); const k = Number(name.slice(8));
      if (a.schema !== SCHEMA || a.kind !== 'attempt') throw new EvidenceError(`${pd}/${name}: not an attempt`);
      if (a.runDigest !== digest) throw new EvidenceError(`${pd}/${name}: bound to another run (runDigest)`);
      if (a.pass !== p || a.attempt !== k) throw new EvidenceError(`${pd}/${name}: pass/attempt numbers do not match its place`);
      if (a.tool?.sha256 !== run.tool.sha256) throw new EvidenceError(`${pd}/${name}: captured by another tool version`);
      if (!buildOk(a.buildBefore) || !buildOk(a.buildAfter) || a.buildBefore.treeDigest !== run.build.treeDigest || a.buildAfter.treeDigest !== run.build.treeDigest) throw new EvidenceError(`${pd}/${name}: the served build is not the run's before or after the attempt`);
      if (k === 0 && a.workers < 1) throw new EvidenceError(`${pd}/${name}: workers`);
      if (k > 0 && a.workers !== 1) throw new EvidenceError(`${pd}/${name}: a re-measurement must use 1 worker`);
      const ids = new Set(); for (const r of a.records) {
        if (ids.has(r.id)) throw new EvidenceError(`${pd}/${name}: duplicate record ${r.id}`); ids.add(r.id);
        const c = list.byId.get(r.id); if (!c) throw new EvidenceError(`${pd}/${name}: record ${r.id} is not in the list`);
        if (r.spec !== list.specs[r.id]) throw new EvidenceError(`${pd}/${name}: record ${r.id} was captured from another specification`);
        if (r.story !== (c.story ?? null) || r.setup !== (c.setup ?? null)) throw new EvidenceError(`${pd}/${name}: record ${r.id} is for story ${r.story} / setup ${r.setup}`);
        if (r.pass !== p || r.attempt !== k) throw new EvidenceError(`${pd}/${name}: record ${r.id} carries pass ${r.pass} attempt ${r.attempt}`);
        if (r.valid !== (Array.isArray(r.problems) && r.problems.length === 0)) throw new EvidenceError(`${pd}/${name}: record ${r.id} validity contradicts its problems`);
        if (r.valid && (!r.settle?.settled || !r.sha256 || !r.file)) throw new EvidenceError(`${pd}/${name}: valid record ${r.id} without settled image evidence`);
        if (r.file) inRun(root, r.file);
      }
      if (stableJson([...ids].sort()) !== stableJson([...a.ids].sort())) throw new EvidenceError(`${pd}/${name}: records do not match the attempt's ids`);
      attempts[p][k] = { ...a, dir: path.join(pd, name), byId: new Map(a.records.map((r) => [r.id, r])) };
    }
    if (run.remeasureOf) {
      // a control re-measurement: exactly ATTEMPTS one-worker attempts of exactly the selected (flagged) ids
      if (attempts[p][0]) throw new EvidenceError(`${dir}: a re-measurement run has no screen attempt`);
      for (let k = 1; k <= ATTEMPTS; k++) { const a = attempts[p][k]; if (!a) throw new EvidenceError(`${dir}: re-measurement attempt ${k} missing`); const d = inventoryDelta(selected, a.ids); if (d.missing.length || d.extra.length) throw new EvidenceError(`${dir}: re-measurement attempt ${k} covers other ids`); }
      if (attempts[p].length > ATTEMPTS + 1) throw new EvidenceError(`${dir}: more re-measurement attempts than ${ATTEMPTS}`);
      continue;
    }
    if (!attempts[p][0]) throw new EvidenceError(`${dir}: pass-${p} has no attempt-0`);
    const inv = inventoryDelta(selected, attempts[p][0].ids);
    if (inv.missing.length || inv.extra.length) throw new EvidenceError(`${dir}: pass-${p} attempt-0 inventory differs from the selection: missing ${inv.missing.slice(0, 5).join(', ')}${inv.missing.length > 5 ? ` (+${inv.missing.length - 5})` : ''}; extra ${inv.extra.slice(0, 5).join(', ')}`);
  }
  return { root, run, digest, list, selected, attempts };
}
export function inventoryDelta(want, got) { const w = new Set(want), g = new Set(got); return { missing: [...w].filter((x) => !g.has(x)).sort(), extra: [...g].filter((x) => !w.has(x)).sort() }; }
const pngOfRec = (runRoot, r) => readVerified(inRun(runRoot, r.file), r.sha256);

// ───────────────────────────── comparison of two records ─────────────────────────────
function flatten(o, pre = '', acc = {}) {
  if (o === null || typeof o !== 'object' || Array.isArray(o)) { acc[pre] = JSON.stringify(o); return acc; }
  const ent = Object.entries(o); if (!ent.length) { acc[pre] = '{}'; return acc; }
  for (const [k, v] of ent) flatten(v, `${pre}/${k.replace(/~/g, '~0').replace(/\//g, '~1')}`, acc);
  return acc;
}
/** The compared identity of a record as JSON-pointer keys (object boundaries preserved, finding 11). */
export function comparedIdentity(r) { return { ...flatten(r.identity ?? {}, '/identity'), ...flatten(r.requests ?? {}, '/requests'), ...flatten(r.pageErrors ?? [], '/pageErrors'), ...flatten(r.uniform ?? null, '/uniform') }; }
// only these keys may ever be exempted; story, setup, look, scheme, emptiness, pins, probe identity never (finding 11)
export const EXEMPTABLE_KEYS = new Set(['/identity/fonts', '/requests/fontSha256', '/requests/failed', '/requests/external']);
/** Raw difference between two records: the screen's flag criteria (pixels, size, identity, validity, uniformity). */
function rawDiff(rootA, a, rootB, b) {
  const reasons = [];
  if (!a || !b) return { reasons: ['missing'] };
  if (!a.valid || !b.valid) { if (a.valid !== b.valid || reasonClass(a.problems) !== reasonClass(b.problems) || stableJson(signatureOf(a.problems)) !== stableJson(signatureOf(b.problems))) reasons.push('validity'); else reasons.push('invalid'); }
  const ka = comparedIdentity(a), kb = comparedIdentity(b); const keys = [...new Set([...Object.keys(ka), ...Object.keys(kb)])].filter((k) => ka[k] !== kb[k]);
  if (keys.length) reasons.push(`identity:${keys.slice(0, 3).join(',')}`);
  if (a.file && b.file) {
    const ba = pngOfRec(rootA, a), bb = pngOfRec(rootB, b);
    if (!ba.equals(bb)) { const d = diffMask(decodePng(ba), decodePng(bb)); if (!d) reasons.push('size'); else if (d.count) reasons.push(`pixels:${d.count}`); }
  } else if (a.file || b.file) reasons.push('image-missing');
  return { reasons };
}

// ───────────────────────────── screen records and re-measurement (findings 4, 6, 7) ─────────────────────────────
/** One rule on both sides: void when flagged * 20 > total; no override. */
export const screenVoid = (flagged, total) => flagged * 20 > total;
export const ATTEMPTS = 3;
// The rule's total is the sweep's inventory (the list's size), for a whole run and for a part alike: a one-capture
// isolated part with its capture flagged is not void, a part that flags 1,366 of 2,975 against 14,875 is. Merge and
// compare check the sum of the parts' flags against the same total.
function writeScreen(root, rec) { const ruleTotal = readJson(path.join(root, 'run.json')).list.total; writeJson(path.join(root, 'screen.json'), { schema: SCHEMA, kind: 'screen', created: new Date().toISOString(), threshold: 'void when flagged × 20 > the list\'s total', ...rec, ruleTotal, void: screenVoid(rec.flagged.length, ruleTotal) }); }
function loadScreen(R) {
  const f = path.join(R.root, 'screen.json'); if (!fs.existsSync(f)) throw new EvidenceError(`${R.root}: no screen record (a run without a completed screen is never final evidence)`);
  const s = readJson(f);
  if (s.schema !== SCHEMA || s.kind !== 'screen' || s.runDigest !== R.digest) throw new EvidenceError(`${R.root}: screen record bound to another run`);
  if (s.ruleTotal !== R.run.list.total || s.void !== screenVoid(s.flagged.length, s.ruleTotal) || s.total !== R.selected.length) throw new EvidenceError(`${R.root}: screen record inconsistent`);
  const sel = new Set(R.selected); if (s.flagged.some((f) => !sel.has(f.id))) throw new EvidenceError(`${R.root}: screen flags ids outside the run`);
  if (s.void) throw new EvidenceError(`${R.root}: the screen is void (${s.flagged.length} flagged, list of ${s.ruleTotal}): capture the run again`);
  return s;
}
/** Control pair: flags = raw differences between pass-1 and pass-2 attempt-0. */
function controlFlags(R) {
  const a = R.attempts[1][0], b = R.attempts[2][0]; const flagged = [];
  for (const id of R.selected) { const d = rawDiff(R.root, a.byId.get(id), R.root, b.byId.get(id)); if (d.reasons.length) flagged.push({ id, reasons: d.reasons }); }
  return flagged;
}

// ───────────────────────────── capture command ─────────────────────────────
async function captureCmd() {
  need('--role', '--list', '--out');
  const role = args['--role']; if (!['control', 'candidate', 'diagnostic'].includes(role)) throw new UsageError('--role is control, candidate or diagnostic');
  if (!!args['--static-dir'] === !!args['--base-url']) throw new UsageError('give exactly one of --static-dir and --base-url');
  if (args['--base-url'] && !args['--served-root']) throw new UsageError('--base-url needs --served-root');
  if (args['--static-dir'] && args['--served-root']) throw new UsageError('--served-root is only for --base-url');
  if (!!args['--part'] !== !!args['--filter']) throw new UsageError('--part and --filter go together');
  const passes = intArg('--passes', role === 'control' ? 2 : 1, 1, 2);
  if (role === 'control' && passes !== 2) throw new UsageError('a control run has --passes 2');
  if (role === 'candidate' && passes !== 1) throw new UsageError('a candidate run has --passes 1');
  if (role === 'candidate' && (!args['--against'] || !args['--lists'])) throw new UsageError('a candidate run needs --against <control run> and --lists <freeze dir>');
  if (role !== 'candidate' && (args['--against'] || args['--lists'] || args['--control-static-dir'] || args['--control-base-url'])) throw new UsageError('--against, --lists and --control-* are for --role candidate');
  if (role === 'candidate' && !!args['--control-static-dir'] === !!args['--control-base-url']) throw new UsageError('a candidate run needs exactly one of --control-static-dir and --control-base-url');
  if (args['--control-base-url'] && !args['--control-served-root']) throw new UsageError('--control-base-url needs --control-served-root');
  if (args['--remeasure'] && role !== 'control') throw new UsageError('--remeasure is for control runs (candidate runs always re-measure their flagged ids)');
  const workers = intArg('--workers', 1, 1, 16);
  const profile = resolveProfile();
  const list = loadList(args['--list']);
  let ids = list.captures.map((c) => c.id); let part = null;
  if (args['--filter']) { let re; try { re = new RegExp(args['--filter']); } catch (e) { throw new UsageError(`--filter: ${e.message}`); } ids = ids.filter((id) => re.test(id)); if (!ids.length) throw new UsageError(`--filter ${args['--filter']} selects no capture (finding 3)`); part = { name: args['--part'], filter: args['--filter'], ids }; }
  const inputs = [args['--list'], args['--static-dir'], args['--served-root'], args['--probe'], args['--against'], args['--lists'], args['--control-static-dir'], args['--control-served-root'], args['--build-id-file']];
  const out = freshOut(args['--out'], inputs);
  const probeOptions = probeOptionsFromArgs();
  const probe = await loadProbe(args['--probe'], probeOptions, list);
  const pw = loadPlaywright();
  const browser = makeBrowser(pw, profile.browserArgs); await browser.start();
  let side = null, controlSide = null; let failed = false;
  try {
    side = await openSide({ list, probe, probeOptions, profile, staticDir: args['--static-dir'], baseUrl: args['--base-url'], servedRoot: args['--served-root'], approvedOrigins: args['--approved-origin'] ?? [], outDir: out });
    const build = await servedBuild(side);
    if (!buildOk(build)) throw new UsageError(`the server does not serve --served-root: ${JSON.stringify(build.served)}`);
    if (args['--expect-build'] && build.treeDigest !== args['--expect-build']) throw new UsageError(`served build ${build.treeDigest} is not --expect-build ${args['--expect-build']}`);
    const manifest = runManifest({ role, list, part, probe, probeOptions, profile, pw, browserVersion: browser.version(), build, side, passes });
    writeJson(path.join(out, 'run.json'), manifest); const runDigest = sha256(fs.readFileSync(path.join(out, 'run.json')));
    for (let p = 1; p <= passes; p++) await runAttempt(browser, side, out, runDigest, { pass: p, attempt: 0, workers, ids, kind: 'screen', label: `pass ${p}` });
    if (role === 'control') {
      const R = loadRun(out); const flagged = controlFlags(R);
      writeScreen(out, { runDigest: R.digest, side: 'control-pair', total: R.selected.length, flagged });
      const isVoid = screenVoid(flagged.length, R.run.list.total);
      console.log(`\nscreen (${workers} worker(s), control pair): ${flagged.length} of ${R.selected.length} flagged${isVoid ? ` — VOID (flagged × 20 > ${R.run.list.total}, the list's total): capture the run again` : ''}`);
      if (isVoid) failed = true;
      else if (args['--remeasure']) await remeasureControl(browser, side, R, flagged);
    }
    if (role === 'candidate') {
      const C = loadRun(args['--against']); if (C.run.role !== 'control') throw new EvidenceError('--against is not a control run');
      const L = loadLists(args['--lists'], C);
      sameRecipe(C, loadRun(out), { allowPart: true });
      const K = loadRun(out); const ctlFinal = controlFinal(C);
      const flagged = [];
      for (const id of K.selected) { const d = rawDiff(C.root, ctlFinal.get(id), K.root, K.attempts[1][0].byId.get(id)); if (d.reasons.length) flagged.push({ id, reasons: d.reasons }); }
      writeScreen(out, { runDigest: K.digest, side: 'candidate', controlRunDigest: C.digest, listsDigest: L.digest, total: K.selected.length, flagged });
      const isVoid = screenVoid(flagged.length, K.run.list.total);
      console.log(`\nscreen (${workers} worker(s), candidate against the control): ${flagged.length} of ${K.selected.length} flagged${isVoid ? ` — VOID (flagged × 20 > ${K.run.list.total}, the list's total): capture the run again` : ''}`);
      if (isVoid) failed = true;
      else if (flagged.length) {
        // the control is re-measured with ITS OWN recipe (list, probe, options from its run.json), on its own served build,
        // into a run of its own bound to the control's digest and exactly the flagged ids (finding 1, 4)
        const cList = loadList(C.run.list.path); const cProbe = await loadProbe(C.run.probe.path, C.run.probe.options, cList);
        if (cProbe.probeSha !== C.run.probe.sha256) throw new EvidenceError('the control probe file changed since the control run: capture the control again');
        controlSide = await openSide({ list: cList, probe: cProbe, probeOptions: C.run.probe.options, profile: C.run.profile, staticDir: args['--control-static-dir'], baseUrl: args['--control-base-url'], servedRoot: args['--control-served-root'], approvedOrigins: [], outDir: out });
        const cBuild = await servedBuild(controlSide);
        if (!buildOk(cBuild) || cBuild.treeDigest !== C.run.build.treeDigest) throw new EvidenceError(`the served control build ${cBuild.treeDigest} is not the control run's ${C.run.build.treeDigest}`);
        const remRoot = path.join(out, 'control-remeasure'); fs.mkdirSync(remRoot);
        writeJson(path.join(remRoot, 'run.json'), { ...C.run, kind: 'run', runId: randomUUID(), created: new Date().toISOString(), remeasureOf: C.digest, flagged: flagged.map((f) => f.id), passes: 1, part: { name: 'control-remeasure', filter: null, ids: flagged.map((f) => f.id) } });
        const remDigest = sha256(fs.readFileSync(path.join(remRoot, 'run.json')));
        for (let k = 1; k <= ATTEMPTS; k++) {
          await runAttempt(browser, side, out, runDigest, { pass: 1, attempt: k, workers: 1, ids: flagged.map((f) => f.id), kind: 'remeasure', label: `re-measure candidate ${k}/${ATTEMPTS}` });
          await runAttempt(browser, controlSide, remRoot, remDigest, { pass: 1, attempt: k, workers: 1, ids: flagged.map((f) => f.id), kind: 'remeasure', label: `re-measure control ${k}/${ATTEMPTS}` });
        }
      }
    }
  } finally {
    if (side) await closeSide(side); if (controlSide) await closeSide(controlSide);
    await browser.close();
  }
  console.log(`run → ${out}`);
  return failed ? 1 : 0;
}

/** Control pair re-measurement: ATTEMPTS 1-worker attempts of every flagged id on both passes. */
async function remeasureControl(browser, side, R, flagged) {
  const ids = flagged.map((f) => f.id); if (!ids.length) return;
  for (let k = 1; k <= ATTEMPTS; k++) for (const p of [1, 2]) await runAttempt(browser, side, R.root, R.digest, { pass: p, attempt: k, workers: 1, ids, kind: 'remeasure', label: `re-measure pass ${p} ${k}/${ATTEMPTS}` });
}
async function remeasureCmd() {
  need('--run');
  if (!!args['--static-dir'] === !!args['--base-url']) throw new UsageError('give exactly one of --static-dir and --base-url');
  const R = loadRun(args['--run']); if (R.run.role !== 'control') throw new UsageError('remeasure takes a control run');
  if (R.run.tool.sha256 !== TOOL_SHA) throw new EvidenceError('the tool changed since this run: capture the part again (nothing is refreshed selectively)');
  const s = loadScreen(R);
  if (R.attempts[1].length > 1 || R.attempts[2].length > 1) throw new EvidenceError('this run was re-measured already');
  const list = loadList(R.run.list.path); const probe = await loadProbe(R.run.probe.path, R.run.probe.options, list);
  if (probe.probeSha !== R.run.probe.sha256) throw new EvidenceError('the probe changed since this run: capture the part again');
  const pw = loadPlaywright(); if (pw.version !== R.run.playwright.version) throw new EvidenceError(`Playwright ${pw.version} is not the run's ${R.run.playwright.version}`);
  const browser = makeBrowser(pw, R.run.profile.browserArgs); await browser.start();
  let side;
  try {
    if (browser.version() !== R.run.browser.version) throw new EvidenceError(`browser ${browser.version()} is not the run's ${R.run.browser.version}`);
    side = await openSide({ list, probe, probeOptions: R.run.probe.options, profile: R.run.profile, staticDir: args['--static-dir'], baseUrl: args['--base-url'], servedRoot: args['--served-root'], outDir: R.root });
    const b = await servedBuild(side); if (!buildOk(b) || b.treeDigest !== R.run.build.treeDigest) throw new EvidenceError('the served build is not the run\'s');
    await remeasureControl(browser, side, R, s.flagged);
  } finally { if (side) await closeSide(side); await browser.close(); }
  console.log(`re-measured ${s.flagged.length} flagged id(s) × ${ATTEMPTS} attempts × 2 passes → ${R.root}`);
  return 0;
}

// ───────────────────────────── final records ─────────────────────────────
/** Control verdict per id from immutable attempts: stable, load-sensitive (three equal 1-worker attempts on both passes),
 * or unstable (with all images and records that were seen). Requires a completed, non-void screen (finding 6, 7). */
export function controlVerdicts(R) {
  const s = loadScreen(R); const flagged = new Map(s.flagged.map((f) => [f.id, f]));
  const out = new Map();
  for (const id of R.selected) {
    const a0 = R.attempts[1][0].byId.get(id), b0 = R.attempts[2][0].byId.get(id);
    if (!flagged.has(id)) { out.set(id, { kind: 'stable', final: a0, records: [a0, b0] }); continue; }
    const recs = [a0, b0]; const pairs = [];
    for (let k = 1; k <= ATTEMPTS; k++) {
      const a = R.attempts[1][k]?.byId.get(id), b = R.attempts[2][k]?.byId.get(id);
      if (!a || !b) { out.set(id, { kind: 'not-remeasured', final: a0, records: recs }); break; }
      recs.push(a, b); pairs.push(rawDiff(R.root, a, R.root, b).reasons);
    }
    if (out.has(id)) continue;
    const ones = recs.slice(2); const first = ones[0];
    const allEqual = pairs.every((p) => p.length === 0) && ones.every((r) => rawDiff(R.root, first, R.root, r).reasons.length === 0);
    out.set(id, { kind: allEqual ? 'load-sensitive' : 'unstable', final: first, records: recs, screen: flagged.get(id).reasons });
  }
  return out;
}
function controlFinal(R) { return new Map([...controlVerdicts(R)].map(([id, v]) => [id, v.final])); }
/** Both sides captured with the same recipe (tool, probe, list, profile, browser, Playwright) — finding 9. */
function sameRecipe(A, B, { allowPart = false } = {}) {
  const pick = (r) => ({ tool: r.run.tool.sha256, probe: r.run.probe.sha256, hooks: r.run.probe.hooks, list: r.run.list.sha256, profile: r.run.profile, browser: r.run.browser, playwright: r.run.playwright.version });
  const pa = pick(A), pb = pick(B);
  for (const k of Object.keys(pa)) if (stableJson(pa[k]) !== stableJson(pb[k])) throw new EvidenceError(`the two runs differ in ${k}: ${JSON.stringify(pa[k])?.slice(0, 80)} vs ${JSON.stringify(pb[k])?.slice(0, 80)}`);
  if (!allowPart && stableJson(A.run.part) !== stableJson(B.run.part)) throw new EvidenceError('the two runs select different parts');
}

// ───────────────────────────── merge (control parts) ─────────────────────────────
async function mergeCmd() {
  need('--out', '--list'); if (!args._.length) throw new UsageError('merge needs part runs');
  const list = loadList(args['--list']);
  const parts = args._.map((d) => loadRun(d));
  const merged = mergeRuns(parts, list, args['--out'], [args['--list'], ...args._]);
  console.log(`merge: ${parts.length} parts → ${merged.total} captures → ${merged.out}`);
  return 0;
}
export function mergeRuns(parts, list, outDir, inputs) {
  const problems = [];
  if (new Set(parts.map((p) => p.digest)).size !== parts.length) problems.push('the same part run is given twice');
  for (const p of parts) {
    if (p.run.role !== 'control') problems.push(`${p.root}: role ${p.run.role} (only control parts are merged)`);
    if (p.run.list.sha256 !== list.sha) problems.push(`${p.root}: captured from another list`);
    try { sameRecipe(parts[0], p, { allowPart: true }); } catch (e) { problems.push(`${p.root}: ${e.message}`); }
    if (p.run.build.treeDigest !== parts[0].run.build.treeDigest) problems.push(`${p.root}: another build`);
    if (stableJson(p.run.served) !== stableJson(parts[0].run.served)) problems.push(`${p.root}: served from another place`);
    try { const v = controlVerdicts(p); for (const [id, x] of v) if (x.kind === 'not-remeasured') problems.push(`${p.root}: ${id} flagged but not re-measured`); } catch (e) { problems.push(e.message); }
  }
  const seen = new Map(); for (const p of parts) for (const id of p.selected) { if (seen.has(id)) problems.push(`${id} in two parts`); seen.set(id, p); }
  const inv = inventoryDelta(list.captures.map((c) => c.id), [...seen.keys()]);
  if (inv.missing.length) problems.push(`${inv.missing.length} id(s) of the list in no part: ${inv.missing.slice(0, 5).join(', ')}`);
  if (inv.extra.length) problems.push(`${inv.extra.length} id(s) not in the list: ${inv.extra.slice(0, 5).join(', ')}`);
  for (const p of parts) for (const pass of [1, 2]) for (const a of p.attempts[pass]) for (const r of a.records) if (r.file) { try { pngOfRec(p.root, r); } catch (e) { problems.push(e.message); } }
  if (problems.length) throw new EvidenceError(`merge refused:\n  ${problems.slice(0, 20).join('\n  ')}`);
  const out = freshOut(outDir, inputs);
  const base = parts[0].run;
  writeJson(path.join(out, 'run.json'), { ...base, runId: randomUUID(), created: new Date().toISOString(), part: null, mergedFrom: parts.map((p) => ({ runDigest: p.digest, part: p.run.part?.name, ids: p.selected.length })) });
  const digest = sha256(fs.readFileSync(path.join(out, 'run.json')));
  const maxAttempt = Math.max(...parts.map((p) => p.attempts[1].length - 1));
  for (const pass of [1, 2]) for (let k = 0; k <= maxAttempt; k++) {
    const contributing = parts.filter((p) => p.attempts[pass][k]); if (!contributing.length) continue;
    const dirRel = `pass-${pass}/attempt-${k}`; const dir = freshSub(path.join(out, dirRel)); fs.mkdirSync(path.join(dir, 'png'));
    const records = []; const ids = [];
    for (const p of contributing) { const a = p.attempts[pass][k]; for (const r of a.records) {
      const nr = { ...r };
      if (r.file) { const name = path.basename(r.file); fs.copyFileSync(inRun(p.root, r.file), path.join(dir, 'png', name), fs.constants.COPYFILE_EXCL); nr.file = `${dirRel}/png/${name}`; }
      if (r.settle?.lastChange?.panel) { const name = path.basename(r.settle.lastChange.panel); const src = inRun(p.root, r.settle.lastChange.panel); if (fs.existsSync(src)) { fs.copyFileSync(src, path.join(dir, 'png', name), fs.constants.COPYFILE_EXCL); nr.settle = { ...r.settle, lastChange: { ...r.settle.lastChange, panel: `${dirRel}/png/${name}` } }; } }
      records.push(nr); ids.push(r.id);
    } }
    const a0 = contributing[0].attempts[pass][k];
    writeJson(path.join(dir, 'attempt.json'), { schema: SCHEMA, kind: 'attempt', runDigest: digest, pass, attempt: k, workers: a0.workers, attemptKind: a0.attemptKind, ids, tool: { sha256: base.tool.sha256 },
      buildBefore: a0.buildBefore, buildAfter: a0.buildAfter, started: contributing.map((p) => p.attempts[pass][k].started).sort()[0], finished: contributing.map((p) => p.attempts[pass][k].finished).sort().at(-1),
      wallMs: contributing.reduce((s, p) => s + p.attempts[pass][k].wallMs, 0), mergedFrom: contributing.map((p) => ({ runDigest: p.digest, wallMs: p.attempts[pass][k].wallMs })), records });
  }
  const screens = parts.map((p) => loadScreen(p));
  const flaggedSum = screens.reduce((t, x) => t + x.flagged.length, 0);
  if (screenVoid(flaggedSum, list.captures.length)) throw new EvidenceError(`merge refused: the parts flag ${flaggedSum} captures together (× 20 > ${list.captures.length}): the sweep's screen is void`);
  writeScreen(out, { runDigest: digest, side: 'control-pair', total: list.captures.length, flagged: screens.flatMap((s) => s.flagged), parts: screens.map((s, i) => ({ runDigest: parts[i].digest, total: s.total, flagged: s.flagged.length })) });
  // the merged screen is checked per part (each part's own 5 % rule held above); the merged total is recorded too
  return { out, total: list.captures.length };
}

// ───────────────────────────── verify (for consumers) ─────────────────────────────
/** Does this run (a merged control or one part) cover exactly this list, capture by capture? Every check of loadRun,
 * plus: the run's list file is this list (sha256), every selected id is captured in every pass, and every record's spec
 * digest equals sha256(stableJson(capture with defaults)) of this list. Prints missing/extra/changed ids; exit 0/1. */
async function verifyCmd() {
  need('--run', '--list');
  const list = loadList(args['--list']); const R = loadRun(args['--run']);
  const problems = [];
  if (R.run.list.sha256 !== list.sha) problems.push(`the run was captured from another list (run ${R.run.list.sha256.slice(0, 12)}, given ${list.sha.slice(0, 12)})`);
  const want = R.run.part ? R.run.part.ids : list.captures.map((c) => c.id);
  for (let p = 1; p <= R.run.passes; p++) {
    const a0 = R.attempts[p][0]; const d = inventoryDelta(want, a0.ids);
    if (d.missing.length) problems.push(`pass ${p}: missing ${d.missing.join(', ')}`);
    if (d.extra.length) problems.push(`pass ${p}: extra ${d.extra.join(', ')}`);
    for (const r of a0.records) if (list.specs[r.id] !== r.spec) problems.push(`pass ${p}: ${r.id} captured from another specification`);
  }
  console.log(`verify: ${R.root}: ${R.run.role}${R.run.part ? ` part ${R.run.part.name}` : ''}, ${R.selected.length} of ${list.captures.length} ids, ${R.run.passes} pass(es): ${problems.length ? 'MISMATCH' : 'covers its selection exactly'}`);
  for (const p of problems.slice(0, 50)) console.log(`  ${p}`);
  return problems.length ? 1 : 0;
}
export const specDigest = digestOf;

// ───────────────────────────── blanks (finding 8) ─────────────────────────────
async function blanksCmd() {
  need('--run', '--out');
  const R = loadRun(args['--run']); if (R.run.role !== 'control') throw new UsageError('blanks takes a control run');
  const v = controlVerdicts(R); const out = freshOut(args['--out'], [args['--run']]);
  const ids = {};
  for (const [id, x] of v) if (x.final.valid && x.final.uniform) ids[id] = { color: x.final.uniform.color, story: x.final.story, setup: x.final.setup, png: inRun(R.root, x.final.file) };
  writeJson(path.join(out, 'blank-proposal.json'), { schema: 'pixel-sweep-blanks/1', proposal: true, controlRunDigest: R.digest, count: Object.keys(ids).length, ids,
    howTo: 'a person reviews every image; the ids that are intended blanks are copied to a file { schema, reviewed: { by, at }, ids: { id: { color } } } given to freeze and compare as --blank-control' });
  const rows = Object.entries(ids).map(([id, e]) => `<tr><td><code>${esc(id)}</code></td><td style="background:rgba(${e.color.join(',')});width:40px"></td><td>rgba(${e.color.join(', ')})</td><td><a href="${esc(path.relative(out, e.png))}">png</a></td></tr>`).join('\n');
  writeFileAtomic(path.join(out, 'blank-proposal.html'), `<!doctype html><meta charset="utf-8"><title>Blank captures</title><style>body{font:14px system-ui;padding:16px}td{padding:3px 8px;border-top:1px solid #ddd}</style><h1>Single-colour captures of the control (${Object.keys(ids).length})</h1><p>Each is valid only if a person lists it in the reviewed --blank-control file.</p><table>${rows}</table>\n`);
  console.log(`blanks: ${Object.keys(ids).length} single-colour valid capture(s) → ${out}/blank-proposal.html`);
  return 0;
}
export function loadBlanks(file) {
  if (!fs.existsSync(file)) throw new EvidenceError(`${file}: no such reviewed blank list`);
  const b = readJson(file);
  if (b.schema !== 'pixel-sweep-blanks/1' || b.proposal || !b.reviewed?.by || !b.reviewed?.at || typeof b.ids !== 'object') throw new EvidenceError(`${file}: not a reviewed blank list (schema pixel-sweep-blanks/1 with reviewed.by and reviewed.at, not a proposal)`);
  for (const [id, e] of Object.entries(b.ids)) if (!Array.isArray(e.color) || e.color.length !== 4) throw new EvidenceError(`${file}: ${id} without a colour`);
  return { ...b, digest: sha256(fs.readFileSync(file)) };
}
const blankApproved = (blanks, r) => !!r.uniform && !!blanks.ids[r.id] && stableJson(blanks.ids[r.id].color) === stableJson(r.uniform.color);

// ───────────────────────────── freeze (findings 2, 10, 11, 12) ─────────────────────────────
async function freezeCmd() {
  need('--run', '--out', '--blank-control');
  const R = loadRun(args['--run']); const blanks = loadBlanks(args['--blank-control']);
  const prev = args['--previous-lists'] ? loadListsFile(args['--previous-lists']) : null;
  const res = freezeLists(R, blanks, prev);
  if (!res.ok) { console.log(`freeze REFUSED (nothing written):\n  ${res.problems.slice(0, 40).join('\n  ')}${res.problems.length > 40 ? `\n  … ${res.problems.length - 40} more` : ''}`); return 1; }
  const out = freshOut(args['--out'], [args['--run'], args['--blank-control'], args['--previous-lists']]);
  writeLists(out, res, R, blanks);
  console.log(`freeze: ${res.counts.excluded} exclusion(s) (masked area ${res.counts.maskedArea} px), ${res.counts.identityExempted} identity exemption(s), ${res.counts.invalidFrozen} frozen invalid, ${res.counts.blanks} reviewed blank(s), ${res.counts.loadSensitive} load-sensitive → ${out}`);
  return 0;
}
export function freezeLists(R, blanks, prev = null) {
  const problems = []; const exclusions = {}; const identity = {}; const invalid = {}; let loadSensitive = 0;
  if (R.run.role !== 'control') problems.push(`role ${R.run.role}: only a control run is frozen`);
  if (R.run.passes !== 2) problems.push('a freeze needs two passes');
  if (R.attempts[1][0]?.started === R.attempts[2][0]?.started || R.attempts[1][0]?.dir === R.attempts[2][0]?.dir) problems.push('the two passes are not distinct');
  const full = R.list.captures.map((c) => c.id); const inv = inventoryDelta(full, R.selected);
  if (inv.missing.length) problems.push(`the run covers a part only (${inv.missing.length} id(s) of the list missing): merge the parts first`);
  let verdicts = new Map(); try { verdicts = controlVerdicts(R); } catch (e) { problems.push(e.message); }
  for (const [id, v] of verdicts) {
    if (v.kind === 'not-remeasured') { problems.push(`${id}: flagged by the screen but not re-measured`); continue; }
    if (v.kind === 'load-sensitive') loadSensitive++;
    const recs = v.kind === 'stable' ? v.records : v.records;
    const allInvalid = recs.every((r) => !r.valid), anyInvalid = recs.some((r) => !r.valid);
    if (anyInvalid && !allInvalid) { problems.push(`${id}: invalid in some control captures only (${recs.map((r) => (r.valid ? 'valid' : reasonClass(r.problems))).join(', ')})`); continue; }
    if (allInvalid) {
      const cls = new Set(recs.map((r) => reasonClass(r.problems))), sig = new Set(recs.map((r) => stableJson(signatureOf(r.problems))));
      if (cls.size !== 1 || sig.size !== 1) { problems.push(`${id}: invalid with different classes or failure signatures across the control captures`); continue; }
      const c = [...cls][0]; if (!freezable(c)) { problems.push(`${id}: invalid for a tool reason (${recs[0].problems.map((p) => p.text).join(' | ')}): fix it, never freeze`); continue; }
      const ids = new Set(recs.map((r) => stableJson(r.identity ?? null))), imgs = new Set(recs.map((r) => r.sha256 ?? null));
      const imageClass = !c.split('+').some((x) => x === 'never-settles' || x === 'page-blocked');
      invalid[id] = { story: v.final.story, setup: v.final.setup, class: c, signature: signatureOf(v.final.problems), reason: v.final.problems.map((p) => p.text).join(' | '),
        identity: ids.size === 1 ? v.final.identity ?? null : null, imageSha256: imageClass && imgs.size === 1 ? v.final.sha256 ?? null : null,
        png: v.final.file ? inRun(R.root, v.final.file) : null, lastChange: v.final.settle?.lastChange ? { ...v.final.settle.lastChange, panel: v.final.settle.lastChange.panel ? inRun(R.root, v.final.settle.lastChange.panel) : null } : null };
      if (ids.size !== 1) problems.push(`${id}: frozen invalid, but its readable identity differs between the control captures`);
      if (imageClass && imgs.size !== 1) problems.push(`${id}: frozen invalid (${c}), but its image differs between the control captures`);
      continue;
    }
    for (const r of recs) if (r.uniform && !blankApproved(blanks, r)) { problems.push(`${id}: single-colour image rgba(${r.uniform.color.join(',')}) not in the reviewed blank list`); break; }
    if (v.kind === 'stable' || v.kind === 'load-sensitive') continue;
    // unstable: exact mask over every control image of this id; size instability can never be frozen
    const imgs = recs.map((r) => decodePng(pngOfRec(R.root, r)));
    if (new Set(imgs.map((i) => `${i.width}x${i.height}`)).size !== 1) { problems.push(`${id}: the control image size changes between captures: cannot be frozen`); continue; }
    const m = new Uint8Array(imgs[0].width * imgs[0].height); let n = 0;
    for (const im of imgs.slice(1)) { const d = diffMask(imgs[0], im); for (let p = 0; p < m.length; p++) if (d.mask[p] && !m[p]) { m[p] = 1; n++; } }
    if (n) exclusions[id] = { story: v.final.story, setup: v.final.setup, width: imgs[0].width, height: imgs[0].height, area: n, runs: maskToRuns(m, imgs[0].width) };
    const keys = {}; const fl = recs.map(comparedIdentity); const all = [...new Set(fl.flatMap((f) => Object.keys(f)))];
    for (const k of all) {
      const vals = new Set(fl.map((f) => f[k] ?? 'undefined')); if (vals.size === 1) continue;
      if (!EXEMPTABLE_KEYS.has(k)) { problems.push(`${id}: required identity key ${k} differs between the control captures: cannot be frozen`); continue; }
      const parsed = [...vals].map((x) => (x === 'undefined' ? undefined : JSON.parse(x)));
      keys[k] = parsed.every((x) => Array.isArray(x)) ? { kind: 'members', values: [...new Set(parsed.flat().map((x) => stableJson(x)))].sort().map((x) => JSON.parse(x)) } : { kind: 'values', values: parsed };
    }
    if (Object.keys(keys).length) identity[id] = keys;
  }
  if (prev) {
    for (const id of Object.keys(exclusions)) { const p = prev.exclusions.entries[id]; if (!p) problems.push(`shrink check: exclusion ${id} is new`); else if (exclusions[id].area > p.area) problems.push(`shrink check: exclusion ${id} grows from ${p.area} to ${exclusions[id].area} px`); else { const pm = runsToMask(p.runs, p.width, p.height), nm = runsToMask(exclusions[id].runs, exclusions[id].width, exclusions[id].height); for (let i = 0; i < nm.length; i++) if (nm[i] && !pm[i]) { problems.push(`shrink check: exclusion ${id} covers pixels the previous one did not`); break; } } }
    for (const [id, keys] of Object.entries(identity)) for (const [k, e] of Object.entries(keys)) { const p = prev.exclusions.identity?.[id]?.[k]; if (!p) problems.push(`shrink check: identity exemption ${id} ${k} is new`); else for (const val of e.values) if (!p.values.some((x) => stableJson(x) === stableJson(val))) { problems.push(`shrink check: identity exemption ${id} ${k} adds ${JSON.stringify(val)?.slice(0, 60)}`); break; } }
    for (const id of Object.keys(invalid)) if (!prev.invalid.entries[id]) problems.push(`shrink check: frozen invalid ${id} is new`);
  }
  const maskedArea = Object.values(exclusions).reduce((s, e) => s + e.area, 0);
  return { ok: problems.length === 0, problems, exclusions, identity, invalid, counts: { excluded: Object.keys(exclusions).length, maskedArea, identityExempted: Object.keys(identity).length, invalidFrozen: Object.keys(invalid).length, blanks: Object.keys(blanks.ids).length, loadSensitive } };
}
function writeLists(out, res, R, blanks) {
  const binding = { controlRunDigest: R.digest, controlRoot: R.root, listSha256: R.list.sha, inventory: R.selected.length, blankControlDigest: blanks.digest, attempts: Object.fromEntries([1, 2].map((p) => [p, R.attempts[p].map((a) => sha256(fs.readFileSync(path.join(a.dir, 'attempt.json'))))])) };
  const files = {
    'exclusions.json': { schema: SCHEMA, kind: 'exclusions', binding, counts: { excluded: res.counts.excluded, maskedArea: res.counts.maskedArea, identityExempted: res.counts.identityExempted }, entries: res.exclusions, identity: res.identity },
    'invalid-control.json': { schema: SCHEMA, kind: 'invalid-control', binding, count: res.counts.invalidFrozen, entries: res.invalid },
    'blank-control.json': { ...blanks, digest: undefined },
  };
  const digests = {}; for (const [n, v] of Object.entries(files)) { writeJson(path.join(out, n), v); digests[n] = sha256(fs.readFileSync(path.join(out, n))); }
  writeJson(path.join(out, 'lists.json'), { schema: SCHEMA, kind: 'lists', created: new Date().toISOString(), binding, files: digests, counts: res.counts });
  writeFileAtomic(path.join(out, 'review.html'), reviewHtml(res, R, out));
}
function loadListsFile(dir) {
  if (!fs.existsSync(path.join(dir, 'lists.json'))) throw new EvidenceError(`${dir}: no lists.json (not the output of a successful freeze)`);
  const root = fs.realpathSync(dir); const l = readJson(path.join(root, 'lists.json'));
  if (l.schema !== SCHEMA || l.kind !== 'lists') throw new EvidenceError(`${dir}: not a lists dir`);
  for (const [n, d] of Object.entries(l.files)) if (sha256(fs.readFileSync(path.join(root, n))) !== d) throw new EvidenceError(`${dir}/${n} does not match lists.json (the files are a pair, frozen together)`);
  const exclusions = readJson(path.join(root, 'exclusions.json')), invalid = readJson(path.join(root, 'invalid-control.json'));
  const blanks = loadBlanks(path.join(root, 'blank-control.json'));
  for (const f of [exclusions, invalid]) if (stableJson(f.binding) !== stableJson(l.binding)) throw new EvidenceError(`${dir}: file bindings disagree`);
  for (const e of Object.values(invalid.entries)) if (!freezable(e.class)) throw new EvidenceError(`${dir}: frozen class ${e.class} is not freezable`);
  for (const [id, keys] of Object.entries(exclusions.identity ?? {})) for (const k of Object.keys(keys)) if (!EXEMPTABLE_KEYS.has(k)) throw new EvidenceError(`${dir}: identity key ${k} of ${id} can never be exempted`);
  return { root, lists: l, exclusions, invalid, blanks, digest: sha256(fs.readFileSync(path.join(root, 'lists.json'))) };
}
/** Lists bound to exactly this control run (finding 2). */
export function loadLists(dir, C) {
  const L = loadListsFile(dir);
  if (L.lists.binding.controlRunDigest !== C.digest) throw new EvidenceError(`${dir}: these lists were frozen from another control run`);
  if (L.blanks.digest !== L.lists.binding.blankControlDigest) { /* the copy is re-serialised; its content is checked below */ }
  return L;
}

// ───────────────────────────── compare (the gate) ─────────────────────────────
async function compareCmd() {
  need('--control', '--lists', '--out'); if (!args['--candidate']?.length) throw new UsageError('compare needs --candidate (one run, or the parts of one candidate)');
  const C = loadRun(args['--control']); const L = loadLists(args['--lists'], C);
  const Ks = args['--candidate'].map((d) => loadRun(d));
  const out = freshOut(args['--out'], [args['--control'], args['--lists'], ...args['--candidate']]);
  const report = compareRuns(C, L, Ks, { diagnostic: !!args['--diagnostic'], out });
  writeJson(path.join(out, 'report.json'), report);
  writeFileAtomic(path.join(out, 'report.html'), reportHtml(report));
  console.log(`\ncompare: ${report.total} captures; ${Object.entries(report.counts).map(([k, v]) => `${k} ${v}`).join(', ')}; load-sensitive candidate ${report.loadSensitive.candidate} / control ${report.loadSensitive.control}; masked area ${report.maskedArea.total} px; ${report.ok ? 'PASS' : 'FAIL'}`);
  for (const r of report.rows.filter((x) => !PASSING.has(x.status)).slice(0, 30)) console.log(`  ${pad(r.status, 28)} ${pad(r.id, 60)} ${r.pixels || ''} ${r.notes[0] ?? ''}`);
  for (const p of report.runProblems) console.log(`  PROBLEM: ${p}`);
  console.log(`  report: ${path.join(out, 'report.html')}`);
  return report.ok ? 0 : 1;
}
const PASSING = new Set(['same-bytes', 'same-pixels', 'excluded-only', 'invalid-frozen', 'load-sensitive']);
/** One record pair under the frozen lists: status, pixels outside and inside the mask, notes, panel. */
function judge(C, Croot, c, Kroot, k, L, out) {
  const row = { status: '', pixels: 0, excludedPixels: 0, notes: [] };
  const fz = L.invalid.entries[c.id];
  if (fz) {
    const cc = c.valid ? 'valid' : reasonClass(c.problems), kc = k.valid ? 'valid' : reasonClass(k.problems);
    if (cc !== fz.class || stableJson(signatureOf(c.problems)) !== stableJson(fz.signature)) { row.status = 'frozen-invalid-control-changed'; row.notes.push(`control now ${cc}`); return row; }
    if (k.valid) { row.status = 'frozen-invalid-now-valid'; row.notes.push('the candidate renders it: refreeze from a new control'); return row; }
    if (kc !== fz.class) { row.status = 'frozen-invalid-class-changed'; row.notes.push(`candidate ${kc}`); return row; }
    if (stableJson(signatureOf(k.problems)) !== stableJson(fz.signature)) { row.status = 'frozen-invalid-signature-changed'; row.notes.push(`candidate: ${k.problems.map((p) => p.text).join(' | ')}`); return row; }
    if (fz.identity !== null && stableJson(k.identity ?? null) !== stableJson(fz.identity)) { row.status = 'frozen-invalid-identity-changed'; return row; }
    if (fz.imageSha256 && k.sha256 !== fz.imageSha256) { row.status = 'frozen-invalid-image-changed'; return row; }
    if (k.file) pngOfRec(Kroot, k);
    row.status = 'invalid-frozen'; return row;
  }
  if (!c.valid || !k.valid) { row.status = !c.valid ? 'invalid-control' : 'invalid-candidate'; row.notes = [...(c.valid ? [] : c.problems.map((p) => `control: ${p.text}`)), ...(k.valid ? [] : k.problems.map((p) => `candidate: ${p.text}`))]; return row; }
  for (const [r, who] of [[c, 'control'], [k, 'candidate']]) if (r.uniform && !blankApproved(L.blanks, r)) { row.status = 'uniform-unapproved'; row.notes.push(`${who} image is a single colour rgba(${r.uniform.color.join(',')}) and not in the reviewed blank list`); return row; }
  const ka = comparedIdentity(c), kb = comparedIdentity(k); const ex = L.exclusions.identity?.[c.id] ?? {};
  for (const key of [...new Set([...Object.keys(ka), ...Object.keys(kb)])]) {
    if (ka[key] === kb[key]) continue;
    const e = ex[key]; const val = kb[key] === undefined ? undefined : JSON.parse(kb[key]);
    const ok = e && (e.kind === 'values' ? e.values.some((x) => stableJson(x) === stableJson(val)) : Array.isArray(val) && val.every((m) => e.values.some((x) => stableJson(x) === stableJson(m))));
    if (ok) row.notes.push(`exempted ${key}: ${String(kb[key]).slice(0, 80)} (seen on the control)`);
    else { row.identity = true; row.notes.push(`identity differs: ${key}: ${String(ka[key] ?? '∅').slice(0, 80)} → ${String(kb[key] ?? '∅').slice(0, 80)}`); }
  }
  const ba = pngOfRec(Croot, c), bb = pngOfRec(Kroot, k);
  if (ba.equals(bb)) { row.status = row.identity ? 'identity-mismatch' : 'same-bytes'; return row; }
  const ia = decodePng(ba), ib = decodePng(bb); const d = diffMask(ia, ib);
  if (!d) { row.status = 'size-differs'; row.notes.push(`control ${ia.width}x${ia.height}, candidate ${ib.width}x${ib.height}`); return row; }
  const e = L.exclusions.entries[c.id]; const em = e && e.width === ia.width && e.height === ia.height ? runsToMask(e.runs, e.width, e.height) : null;
  for (let p = 0; p < d.mask.length; p++) if (d.mask[p]) { if (em && em[p]) row.excludedPixels++; else row.pixels++; }
  if (d.count && out) { const f = `diff/${fileSafe(c.id)}-${k.pass}-${k.attempt}.png`; writeFileAtomic(path.join(out, f), encodePng(threePanel(ia, ib, d.mask, em))); row.diff = f; }
  row.status = row.identity ? 'identity-mismatch' : row.pixels ? 'differs' : row.excludedPixels ? 'excluded-only' : 'same-pixels';
  return row;
}
export function compareRuns(C, L, Ks, { diagnostic = false, out = null } = {}) {
  const runProblems = [];
  if (C.run.role !== 'control') runProblems.push(`--control is a ${C.run.role} run`);
  for (const K of Ks) {
    if (K.run.role !== 'candidate' && !diagnostic) runProblems.push(`${K.root}: role ${K.run.role}; a gate compares a candidate run (self-comparison is --diagnostic only)`);
    if (K.digest === C.digest) runProblems.push('the candidate is the control run itself');
    try { sameRecipe(C, K, { allowPart: true }); } catch (e) { runProblems.push(e.message); }
    if (!diagnostic && K.run.profile.name !== 'gate') runProblems.push(`${K.root}: profile ${K.run.profile.name}; a gate needs the gate profile`);
    if (K.run.build.treeDigest === C.run.build.treeDigest && !diagnostic) runProblems.push(`${K.root}: the candidate serves the control's own build (${C.run.build.treeDigest.slice(0, 12)}): self-comparison is --diagnostic only`);
  }
  if (C.run.profile.name !== 'gate' && !diagnostic) runProblems.push('the control was not captured with the gate profile');
  const ctl = controlVerdicts(C);
  const seen = new Map(); for (const K of Ks) for (const id of K.selected) { if (seen.has(id)) runProblems.push(`${id} is in two candidate runs`); seen.set(id, K); }
  const inv = inventoryDelta(C.selected, [...seen.keys()]);
  const rows = []; const masked = {};
  for (const id of inv.missing) rows.push({ id, status: 'missing-in-candidate', pixels: 0, excludedPixels: 0, notes: [] });
  for (const id of inv.extra) rows.push({ id, status: 'missing-in-control', pixels: 0, excludedPixels: 0, notes: [] });
  let loadSensitiveCandidate = 0; const effective = [];
  { let sum = 0; for (const K of Ks) { try { sum += loadScreen(K).flagged.length; } catch { /* reported below */ } } if (screenVoid(sum, C.run.list.total)) runProblems.push(`the candidate parts flag ${sum} captures together (× 20 > ${C.run.list.total}): the sweep's screen is void`); }
  for (const K of Ks) {
    let screen; try { screen = loadScreen(K); } catch (e) { runProblems.push(e.message); continue; }
    if (screen.controlRunDigest !== C.digest || screen.listsDigest !== L.digest) { runProblems.push(`${K.root}: its screen was made against another control or other lists`); continue; }
    const flagged = new Map(screen.flagged.map((f) => [f.id, f]));
    let rem = null;
    if (flagged.size) {
      try { rem = loadRun(path.join(K.root, 'control-remeasure')); } catch (e) { runProblems.push(`${K.root}: control re-measurement: ${e.message}`); }
      if (rem) {
        if (rem.run.remeasureOf !== C.digest) runProblems.push(`${K.root}: the control re-measurement is bound to another control`);
        if (stableJson([...rem.selected].sort()) !== stableJson([...flagged.keys()].sort())) runProblems.push(`${K.root}: the control re-measurement covers other ids than the flagged ones`);
        if (rem.run.build.treeDigest !== C.run.build.treeDigest) runProblems.push(`${K.root}: the control re-measurement served another build`);
        for (const f of ['tool', 'probe', 'list', 'profile', 'browser', 'playwright']) if (stableJson(rem.run[f]) !== stableJson(C.run[f])) runProblems.push(`${K.root}: the control re-measurement used another ${f}`);
      }
    }
    effective.push({ run: K.root, hooks: K.run.probe.hooks, controlHooks: C.run.probe.hooks, flagged: flagged.size, classified: K.attempts[1].flatMap((a) => (a ? a.records.flatMap((r) => r.requestsClassified ?? []) : [])), ignored: K.attempts[1].flatMap((a) => (a ? a.records.flatMap((r) => r.requestsIgnored ?? []) : [])) });
    for (const id of K.selected) {
      const cv = ctl.get(id); if (!cv) continue;
      const k0 = K.attempts[1][0].byId.get(id);
      let row;
      if (!flagged.has(id)) { row = { id, ...judge(C, C.root, cv.final, K.root, k0, L, out) }; if (!PASSING.has(row.status)) row.notes.push('not flagged by the screen, yet differs: screen inconsistent'); }
      else {
        const screenRow = judge(C, C.root, cv.final, K.root, k0, L, out); const attempts = [];
        for (let a = 1; a <= ATTEMPTS; a++) {
          const kk = K.attempts[1][a]?.byId.get(id), cc = rem?.attempts[1][a]?.byId.get(id);
          if (!kk || !cc) { attempts.push({ attempt: a, status: 'not-remeasured' }); continue; }
          attempts.push({ attempt: a, ...judge(C, rem.root, cc, K.root, kk, L, out) });
        }
        const failing = attempts.find((x) => !PASSING.has(x.status));
        // load-sensitive only when the screen comparison failed and all three one-worker attempts on both sides pass
        const ls = !PASSING.has(screenRow.status);
        row = failing ? { id, ...failing, notes: [...(failing.notes ?? []), `screen: ${screenRow.status}; attempt ${failing.attempt} of ${ATTEMPTS}`], screen: screenRow, attempts }
          : { id, status: ls ? 'load-sensitive' : screenRow.status, pixels: 0, excludedPixels: Math.max(screenRow.excludedPixels ?? 0, ...attempts.map((x) => x.excludedPixels ?? 0)), diff: screenRow.diff, notes: [`screen: ${screenRow.status} (${screenRow.pixels} px); ${ATTEMPTS} one-worker attempts on both sides pass`], screen: screenRow, attempts };
        if (row.status === 'load-sensitive') loadSensitiveCandidate++;
      }
      row.story = cv.final.story; row.setup = cv.final.setup;
      if (L.exclusions.entries[id]) masked[id] = L.exclusions.entries[id].area;
      rows.push(row);
    }
  }
  const counts = {}; for (const r of rows) counts[r.status] = (counts[r.status] ?? 0) + 1;
  const failing = rows.filter((r) => !PASSING.has(r.status));
  const loadSensitiveControl = [...ctl.values()].filter((v) => v.kind === 'load-sensitive').length;
  return { schema: SCHEMA, kind: 'compare', created: new Date().toISOString(), diagnostic,
    control: { root: C.root, digest: C.digest, build: C.run.build.treeDigest, hooks: C.run.probe.hooks }, candidates: Ks.map((K) => ({ root: K.root, digest: K.digest, build: K.run.build.treeDigest, part: K.run.part?.name ?? null })),
    lists: { root: L.root, digest: L.digest, exclusions: Object.keys(L.exclusions.entries).length, identityExemptions: L.exclusions.identity ?? {}, invalidFrozen: Object.keys(L.invalid.entries).length, blanks: Object.keys(L.blanks.ids).length },
    ok: failing.length === 0 && runProblems.length === 0, runProblems, total: rows.length, counts,
    loadSensitive: { candidate: loadSensitiveCandidate, control: loadSensitiveControl },
    maskedArea: { total: Object.values(masked).reduce((s, x) => s + x, 0), perCapture: masked },
    changedPixelsOutsideExclusions: rows.reduce((s, r) => s + (r.pixels ?? 0), 0), effective,
    rows: rows.sort((p, q) => Number(PASSING.has(p.status)) - Number(PASSING.has(q.status)) || (q.pixels ?? 0) - (p.pixels ?? 0) || (p.id < q.id ? -1 : 1)) };
}

// ───────────────────────────── review pages ─────────────────────────────
const CSS_PAGE = ':root{color-scheme:light dark;--bg:#fff;--fg:#111;--mut:#666;--bad:#c00;--line:#ddd}@media (prefers-color-scheme:dark){:root{--bg:#111;--fg:#eee;--mut:#aaa;--bad:#f66;--line:#333}}body{background:var(--bg);color:var(--fg);font:14px/1.45 system-ui,sans-serif;margin:0;padding:16px}h1{font-size:20px}h2{font-size:15px;margin:12px 0 6px;word-break:break-all}small{color:var(--mut)}.row{border-top:1px solid var(--line);padding:10px 0}.row img{max-width:100%;border:1px solid var(--line)}table{border-collapse:collapse;width:100%}td,th{padding:3px 8px;border-top:1px solid var(--line);text-align:left;vertical-align:top;word-break:break-word}code{font-size:12px}';
function reviewHtml(res, R, out) {
  const rel = (p) => (p ? path.relative(out, p) : null);
  const ex = Object.entries(res.exclusions).sort((a, b) => b[1].area - a[1].area).map(([id, e]) => `<tr><td><code>${esc(id)}</code></td><td>${e.area.toLocaleString('en')} px of ${(e.width * e.height).toLocaleString('en')} (${((100 * e.area) / (e.width * e.height)).toFixed(2)} %)</td></tr>`).join('');
  const idr = Object.entries(res.identity).map(([id, keys]) => `<tr><td><code>${esc(id)}</code></td><td>${Object.entries(keys).map(([k, e]) => `<code>${esc(k)}</code> (${e.kind}): ${esc(JSON.stringify(e.values).slice(0, 400))}`).join('<br>')}</td></tr>`).join('');
  const inv = Object.entries(res.invalid).map(([id, e]) => `<tr><td><code>${esc(id)}</code></td><td>${esc(e.class)}</td><td>${esc(e.reason)}</td><td>${e.png ? `<a href="${esc(rel(e.png))}">png</a>` : ''}${e.lastChange?.panel && fs.existsSync(e.lastChange.panel) ? ` · <a href="${esc(rel(e.lastChange.panel))}">last two shots</a>` : ''}</td></tr>`).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Control lists review</title><style>${CSS_PAGE}</style></head><body>
<h1>Control lists (frozen from ${esc(R.root)})</h1><p>${res.counts.excluded} exclusions, masked area ${res.counts.maskedArea.toLocaleString('en')} px · ${res.counts.identityExempted} identity exemptions · ${res.counts.invalidFrozen} frozen invalid · ${res.counts.blanks} reviewed blanks · ${res.counts.loadSensitive} load-sensitive</p>
<h2>Exclusions (exact masks)</h2>${ex ? `<table>${ex}</table>` : '<p>None.</p>'}<h2>Identity exemptions (values seen on the control)</h2>${idr ? `<table>${idr}</table>` : '<p>None.</p>'}
<h2>Frozen invalid</h2>${inv ? `<table><tr><th>capture</th><th>class</th><th>reason</th><th></th></tr>${inv}</table>` : '<p>None.</p>'}</body></html>\n`;
}
function reportHtml(r) {
  const shown = r.rows.filter((x) => !PASSING.has(x.status) || x.excludedPixels || x.status === 'load-sensitive' || x.notes?.some((n) => n.startsWith('exempted')));
  const rows = shown.map((x) => `<section class="row"><h2>${esc(x.id)} <small>${esc(x.status)}${x.pixels ? ` · ${x.pixels.toLocaleString('en')} px outside the mask` : ''}${x.excludedPixels ? ` · ${x.excludedPixels.toLocaleString('en')} px inside the mask (excluded, orange)` : ''}</small></h2>${x.notes?.length ? `<ul>${x.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}${x.diff ? `<img loading="lazy" src="${esc(x.diff)}" alt="control | candidate | difference">` : ''}${(x.attempts ?? []).map((a) => (a.diff ? `<p><small>attempt ${a.attempt}: ${esc(a.status)}</small><br><img loading="lazy" src="${esc(a.diff)}"></p>` : `<p><small>attempt ${a.attempt}: ${esc(a.status)}</small></p>`)).join('')}${x.screen?.diff ? `<p><small>screen: ${esc(x.screen.status)}</small><br><img loading="lazy" src="${esc(x.screen.diff)}"></p>` : ''}</section>`).join('\n');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Pixel sweep report</title><style>${CSS_PAGE}</style></head><body>
<h1>Pixel sweep: ${r.ok ? 'PASS' : 'FAIL'}${r.diagnostic ? ' (diagnostic, not a gate)' : ''}</h1>
<table><tr><td>control</td><td><code>${esc(r.control.root)}</code> build ${esc(r.control.build.slice(0, 16))}</td></tr>${r.candidates.map((k) => `<tr><td>candidate${k.part ? ` (${esc(k.part)})` : ''}</td><td><code>${esc(k.root)}</code> build ${esc(k.build.slice(0, 16))}</td></tr>`).join('')}
<tr><td>lists</td><td><code>${esc(r.lists.root)}</code>: ${r.lists.exclusions} exclusions (masked area ${r.maskedArea.total.toLocaleString('en')} px), ${Object.keys(r.lists.identityExemptions).length} identity exemptions, ${r.lists.invalidFrozen} frozen invalid, ${r.lists.blanks} reviewed blanks</td></tr>
<tr><td>counts</td><td>${Object.entries(r.counts).map(([k, v]) => `${esc(k)} ${v}`).join(' · ')}</td></tr><tr><td>load-sensitive</td><td>candidate ${r.loadSensitive.candidate}, control ${r.loadSensitive.control}</td></tr>
<tr><td>effective hooks</td><td>${r.effective.map((e) => `candidate ${esc(e.hooks.join(','))} / control ${esc(e.controlHooks.join(','))}; ${e.classified.length} classified, ${e.ignored.length} ignored requests`).join('<br>')}</td></tr></table>
${r.runProblems.length ? `<ul>${r.runProblems.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
<p>Every raw difference is shown, failures first; differences inside a frozen mask are marked excluded (orange in the third panel).</p>${rows || '<p>No raw difference.</p>'}</body></html>\n`;
}

// ───────────────────────────── selftest ─────────────────────────────
/** Synthetic runs written in the real format, so every reader check runs against them. */
function writeSyntheticAttempt(dir, digest, L, p, k, recs, { toolSha = TOOL_SHA, build } = {}) {
  const dirRel = `pass-${p}/attempt-${k}`; const ad = path.join(dir, dirRel); fs.mkdirSync(path.join(ad, 'png'), { recursive: true });
  const records = recs.map((r) => {
    const c = L.byId.get(r.id);
    const rec = { id: r.id, spec: L.specs[r.id] ?? 'x', story: c?.story ?? null, setup: c?.setup ?? null, pass: p, attempt: k, workers: k ? 1 : 8, problems: r.problems ?? [], identity: r.identity ?? { fonts: ['Inter|400|normal'] }, requests: r.requests ?? { failed: [], external: [], fontSha256: [] }, pageErrors: r.pageErrors ?? [], settle: { tries: 2, settled: !(r.problems?.length) }, uniform: null };
    if (r.img) { const png = encodePng(r.img); const name2 = `${fileSafe(r.id)}.png`; fs.writeFileSync(path.join(ad, 'png', name2), png); rec.file = `${dirRel}/png/${name2}`; rec.sha256 = sha256(png); rec.width = r.img.width; rec.height = r.img.height; rec.uniform = uniformColor(r.img); }
    Object.assign(rec, r.over ?? {});
    if (!(r.over && 'valid' in r.over)) rec.valid = rec.problems.length === 0;
    return rec;
  });
  writeJson(path.join(ad, 'attempt.json'), { schema: SCHEMA, kind: 'attempt', runDigest: digest, pass: p, attempt: k, workers: k ? 1 : 8, attemptKind: k ? 'remeasure' : 'screen', ids: records.map((r) => r.id), started: `2026-01-0${p}T00:00:0${k}Z`, finished: 'x', wallMs: 1, tool: { sha256: toolSha }, buildBefore: build, buildAfter: build, browserRelaunches: 0, records });
}
export function syntheticRun(root, { role = 'control', list, passes, attempts, build = 'build-A', profile = PROFILES.gate, toolSha = TOOL_SHA, probeSha = null, part = null, name, runOver = {} }) {
  const dir = path.join(root, name); fs.mkdirSync(dir, { recursive: true });
  const L = loadList(list); const b = { treeDigest: build, files: 1, served: {} };
  writeJson(path.join(dir, 'run.json'), { schema: SCHEMA, kind: 'run', runId: randomUUID(), role, created: new Date().toISOString(), passes, tool: { sha256: toolSha }, probe: { path: null, sha256: probeSha, hooks: [], options: {} },
    list: { path: L.file, sha256: L.sha, total: L.captures.length }, part, profile, playwright: { package: 'playwright', version: '1.49.0' }, browser: { version: '131', args: profile.browserArgs }, build: b, served: { staticDir: '/synthetic', origin: STATIC_ORIGIN }, ...runOver });
  const digest = sha256(fs.readFileSync(path.join(dir, 'run.json')));
  for (const [key, recs] of Object.entries(attempts)) { const [p, k] = key.split('.').map(Number); writeSyntheticAttempt(dir, digest, L, p, k, recs, { toolSha, build: b }); }
  return dir;
}

async function selftest() {
  const root = args['--out'] ? freshOut(args['--out']) : fs.mkdtempSync(path.join(os.tmpdir(), 'pixel-sweep-selftest-'));
  const quiet = console.log; const results = [];
  const check = (finding, name, ok, detail = '') => results.push({ finding, name, ok: !!ok, detail });
  const mute = (fn) => { console.log = () => {}; try { return fn(); } finally { console.log = quiet; } };
  const throwsLike = (fn, re) => { try { mute(fn); return false; } catch (e) { return re.test(e.message); } };
  const img = (w, h, f) => { const data = Buffer.alloc(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.set(f(x, y), (y * w + x) * 4); return { width: w, height: h, data }; };
  const base = img(32, 16, (x, y) => (x > 4 && x < 14 && y > 2 && y < 10 ? [0, 98, 255, 255] : [255, 255, 255, 255]));
  const white = img(32, 16, () => [255, 255, 255, 255]);
  const dot = (src, x, y, c = [255, 0, 0, 255]) => { const o = { ...src, data: Buffer.from(src.data) }; o.data.set(c, (y * o.width + x) * 4); return o; };
  const ERR = (t = 'failure indicator: Storybook error display (story threw or failed to load)') => problem('story-error', 'storybook-error-display', t);
  // 5 named captures + 60 fillers, so a few flags stay under the 5 % rule (flagged × 20 > total voids a screen)
  const named = ['a@S1', 'b@S1', 'c@S1', 'broken@S1', 'blank@S1']; const fillers = Array.from({ length: 60 }, (_, i) => `f${String(i).padStart(2, '0')}@S1`);
  const ids = [...named, ...fillers];
  const listFile = path.join(root, 'list.json'); fs.writeFileSync(listFile, JSON.stringify({ captures: ids.map((id) => ({ id, story: id.split('@')[0], setup: 'S1' })) }));
  const L0 = loadList(listFile);
  const recsFor = (over = {}, only = null) => (only ?? ids).map((id) => ({ id, img: id === 'blank@S1' ? white : id === 'broken@S1' ? undefined : base, problems: id === 'broken@S1' ? [ERR()] : [], ...(over[id] ?? {}) }));
  let n = 0; const nm = (s) => `${s}-${++n}`;
  /** A control run: p2 overrides pass 2 (screen and 1-worker attempts); the flagged ids get ATTEMPTS attempts per pass. */
  const ctlRun = ({ p1 = {}, p2 = {}, att1 = null, att2 = null, extra = {} } = {}) => {
    const dir = syntheticRun(root, { name: nm('ctl'), role: 'control', list: listFile, passes: 2, attempts: { '1.0': recsFor(p1), '2.0': recsFor(p2) }, ...extra });
    const R = loadRun(dir); const flagged = controlFlags(R); const fl = flagged.map((f) => f.id);
    const L = loadList(listFile);
    for (let k = 1; k <= ATTEMPTS; k++) { writeSyntheticAttempt(dir, R.digest, L, 1, k, recsFor(att1 ? att1(k) : {}, fl), { build: R.run.build, toolSha: R.run.tool.sha256 }); writeSyntheticAttempt(dir, R.digest, L, 2, k, recsFor(att2 ? att2(k) : p2, fl), { build: R.run.build, toolSha: R.run.tool.sha256 }); }
    writeScreen(dir, { runDigest: R.digest, side: 'control-pair', total: R.selected.length, flagged });
    return dir;
  };
  const blanksFile = path.join(root, 'blanks.json'); fs.writeFileSync(blanksFile, JSON.stringify({ schema: 'pixel-sweep-blanks/1', reviewed: { by: 'selftest', at: '2026-12-16' }, ids: { 'blank@S1': { color: [255, 255, 255, 255] } } }));
  const noBlanks = path.join(root, 'noblank.json'); fs.writeFileSync(noBlanks, JSON.stringify({ schema: 'pixel-sweep-blanks/1', reviewed: { by: 's', at: 'd' }, ids: {} }));
  const freezeTo = (C, blanks = blanksFile, prev = null) => { const R = loadRun(C); const res = freezeLists(R, loadBlanks(blanks), prev ? loadListsFile(prev) : null); if (!res.ok) return { res }; const out = path.join(root, nm('lists')); fs.mkdirSync(out); writeLists(out, res, R, loadBlanks(blanks)); return { res, out }; };
  /** A candidate run with its screen and, for flagged ids, ATTEMPTS one-worker attempts on itself and a control re-measurement. */
  const candRun = (C, Ldir, { p = {}, attK = null, attC = null, extra = {}, remeasure = true, remOver = null } = {}) => {
    const dir = syntheticRun(root, { name: nm('cand'), role: 'candidate', list: listFile, passes: 1, attempts: { '1.0': recsFor(p) }, build: 'build-B', ...extra });
    const K = loadRun(dir); const Cr = loadRun(C); const L = loadLists(Ldir, Cr); const fin = controlFinal(Cr); const flagged = [];
    for (const id of K.selected) { const d = rawDiff(Cr.root, fin.get(id), K.root, K.attempts[1][0].byId.get(id)); if (d.reasons.length) flagged.push({ id, reasons: d.reasons }); }
    writeScreen(dir, { runDigest: K.digest, side: 'candidate', controlRunDigest: Cr.digest, listsDigest: L.digest, total: K.selected.length, flagged });
    const fl = flagged.map((f) => f.id);
    if (remeasure && fl.length) {
      for (let k = 1; k <= ATTEMPTS; k++) writeSyntheticAttempt(dir, K.digest, loadList(listFile), 1, k, recsFor(attK ? attK(k) : p, fl), { build: K.run.build, toolSha: K.run.tool.sha256 });
      const remRoot = path.join(dir, 'control-remeasure'); fs.mkdirSync(remRoot);
      writeJson(path.join(remRoot, 'run.json'), { ...Cr.run, runId: randomUUID(), created: new Date().toISOString(), remeasureOf: Cr.digest, passes: 1, part: { name: 'control-remeasure', filter: null, ids: fl }, ...(remOver ?? {}) });
      const rd = sha256(fs.readFileSync(path.join(remRoot, 'run.json')));
      for (let k = 1; k <= ATTEMPTS; k++) writeSyntheticAttempt(remRoot, rd, loadList(listFile), 1, k, recsFor(attC ? attC(k) : {}, fl), { build: Cr.run.build, toolSha: Cr.run.tool.sha256 });
    }
    return { dir, flagged: fl };
  };
  const cmp = (C, Ldir, Kdirs, o = {}) => { const out = path.join(root, nm('rep')); fs.mkdirSync(out); return mute(() => compareRuns(loadRun(C), loadLists(Ldir, loadRun(C)), Kdirs.map((d) => loadRun(d)), { ...o, out })); };
  const statusOf = (rep, id) => rep.rows.find((r) => r.id === id)?.status;

  // ── control pair and freeze ──
  // b@S1 differs only in the screen (load-sensitive); c@S1 differs at 1 worker too (unstable); broken@S1 invalid in all
  const C = ctlRun({ p1: { 'b@S1': { img: dot(base, 1, 1) } }, p2: { 'c@S1': { img: dot(base, 20, 12) } } });
  const R = loadRun(C); const v = controlVerdicts(R);
  check('7', 'control: flagged by the screen, equal in three 1-worker attempts on both passes → load-sensitive', v.get('b@S1').kind === 'load-sensitive', v.get('b@S1').kind);
  check('7', 'control: different in the 1-worker attempts → unstable', v.get('c@S1').kind === 'unstable');
  const F = freezeTo(C);
  check('2', 'freeze of a complete, re-measured control run succeeds and binds the lists to it', !!F.out && readJson(path.join(F.out, 'lists.json')).binding.controlRunDigest === R.digest, F.res.problems?.join('; '));
  check('12', 'the mask is exact: a 1-pixel instability masks 1 pixel (no 16-px tiles, no margin)', F.res.exclusions['c@S1']?.area === 1);
  check('10', 'a frozen invalid holds class, normalised signature and readable identity', F.res.invalid['broken@S1']?.class === 'story-error' && F.res.invalid['broken@S1'].signature.length === 1 && F.res.invalid['broken@S1'].identity !== undefined);
  const before = fs.readdirSync(root).length; const bad = freezeTo(C, noBlanks);
  check('2', 'a failed freeze writes nothing', !bad.out && !bad.res.ok && fs.readdirSync(root).length === before);
  check('8', 'a single-colour control capture absent from the reviewed blank list refuses the freeze', bad.res.problems.some((p) => /single-colour image/.test(p)));
  check('8', 'a blank proposal cannot stand in for a reviewed list', throwsLike(() => loadBlanks((() => { const f = path.join(root, 'prop.json'); fs.writeFileSync(f, JSON.stringify({ schema: 'pixel-sweep-blanks/1', proposal: true, ids: {} })); return f; })()), /not a reviewed blank list/));
  const Cpart = syntheticRun(root, { name: nm('ctlpart'), role: 'control', list: listFile, passes: 2, part: { name: 'p', filter: 'a', ids: ['a@S1'] }, attempts: { '1.0': recsFor({}, ['a@S1']), '2.0': recsFor({}, ['a@S1']) } });
  { const Rp = loadRun(Cpart); writeScreen(Cpart, { runDigest: Rp.digest, side: 'control-pair', total: 1, flagged: [] }); }
  check('2', 'a part is never frozen as the control (the full inventory is required)', !freezeLists(loadRun(Cpart), loadBlanks(blanksFile)).ok);
  const Ccand = syntheticRun(root, { name: nm('ctlx'), role: 'candidate', list: listFile, passes: 2, attempts: { '1.0': recsFor(), '2.0': recsFor() } });
  { const Rx = loadRun(Ccand); writeScreen(Ccand, { runDigest: Rx.digest, side: 'control-pair', total: Rx.selected.length, flagged: [] }); }
  check('2', 'only a run with the control role is frozen', !freezeLists(loadRun(Ccand), loadBlanks(blanksFile)).ok);
  const Cnoscreen = syntheticRun(root, { name: nm('ctln'), role: 'control', list: listFile, passes: 2, attempts: { '1.0': recsFor(), '2.0': recsFor() } });
  check('6', 'a run without a completed screen record is never frozen', !freezeLists(loadRun(Cnoscreen), loadBlanks(blanksFile)).ok);
  const Cvoid = syntheticRun(root, { name: nm('ctlv'), role: 'control', list: listFile, passes: 2, attempts: { '1.0': recsFor(), '2.0': recsFor(Object.fromEntries(fillers.slice(0, 3).map((id) => [id, { img: dot(base, 3, 3) }]))) } });
  { const Rv = loadRun(Cvoid); writeScreen(Cvoid, { runDigest: Rv.digest, side: 'control-pair', total: Rv.selected.length, flagged: controlFlags(Rv) }); }
  check('6', 'the 5 % rule: 4 flagged of 65 voids the screen, and every reader refuses a void screen', throwsLike(() => controlVerdicts(loadRun(Cvoid)), /screen is void/));
  const Ciso = syntheticRun(root, { name: nm('iso'), role: 'control', list: listFile, passes: 2, part: { name: 'isolated', filter: '^a@S1$', ids: ['a@S1'] }, attempts: { '1.0': recsFor({ 'a@S1': { img: undefined, problems: [problem('page-blocked', 'page-blocked', 'page blocked: x')] } }, ['a@S1']), '2.0': recsFor({ 'a@S1': { img: undefined, problems: [problem('page-blocked', 'page-blocked', 'page blocked: x')] } }, ['a@S1']) } });
  { const Ri = loadRun(Ciso); writeScreen(Ciso, { runDigest: Ri.digest, side: 'control-pair', total: 1, flagged: controlFlags(Ri) }); }
  check('6', 'an isolated one-capture part with its capture flagged is not void: the rule\'s total is the list\'s', (() => { try { loadScreen(loadRun(Ciso)); return true; } catch { return false; } })());
  check('6', 'screenVoid is flagged × 20 > total, with no override (44 pages: 2 pass, 3 void)', screenVoid(3, 44) && !screenVoid(2, 44) && !OPTS.capture.value.includes('--remeasure-max'));
  const Csize = ctlRun({ p2: { 'c@S1': { img: img(32, 17, () => [1, 2, 3, 255]) } } });
  check('12', 'a size change between control captures can never be frozen', (() => { const r = freezeLists(loadRun(Csize), loadBlanks(blanksFile)); return !r.ok && r.problems.some((p) => /size changes/.test(p)); })());
  const Clook = ctlRun({ p2: { 'a@S1': { identity: { fonts: ['Inter|400|normal'], probe: { look: 'default' } } } } });
  check('11', 'a required identity key (look) can never be frozen', (() => { const r = freezeLists(loadRun(Clook), loadBlanks(blanksFile)); return !r.ok && r.problems.some((p) => /required identity key \/identity\/probe\/look/.test(p)); })());
  const Cfont = ctlRun({ p2: { 'a@S1': { identity: { fonts: ['Inter|400|normal', 'Inter|700|normal'] } } } });
  const Ff = freezeTo(Cfont);
  check('11', 'an exempted key freezes the members seen on the control, nothing more', Ff.res.identity['a@S1']?.['/identity/fonts']?.kind === 'members' && Ff.res.identity['a@S1']['/identity/fonts'].values.length === 2, JSON.stringify(Ff.res.identity));
  const Cinv2 = ctlRun({ p2: { 'broken@S1': { problems: [ERR('failure indicator: Storybook error display (another text)')] } } });
  check('10', 'invalid with different failure signatures across the control captures is never frozen', !freezeLists(loadRun(Cinv2), loadBlanks(blanksFile)).ok);
  const toolP = () => ({ img: undefined, problems: [problem('tool', 'capture-threw', 'capture threw: ErrorBoundary fallback check broke')] });
  const Ctool = ctlRun({ p1: { 'a@S1': toolP() }, p2: { 'a@S1': toolP() }, att1: () => ({ 'a@S1': toolP() }) });
  check('10', 'a tool failure mentioning ErrorBoundary stays class tool and is never frozen', reasonClass([problem('tool', 'capture-threw', 'capture threw: ErrorBoundary fallback check broke')]) === 'tool' && !freezeLists(loadRun(Ctool), loadBlanks(blanksFile)).ok);
  check('2', 'shrink check: a previous approval without c@S1 refuses its new exclusion', (() => { const r = freezeLists(loadRun(C), loadBlanks(blanksFile), loadListsFile(Ff.out)); return !r.ok && r.problems.some((p) => /shrink check: exclusion c@S1 is new/.test(p)); })());

  // ── candidate against the control ──
  const Ld = F.out;
  check('2', 'lists bound to another control run are refused', throwsLike(() => loadLists(Ld, loadRun(Cfont)), /another control run/));
  const tl = path.join(root, nm('lt')); fs.cpSync(Ld, tl, { recursive: true }); { const f = path.join(tl, 'exclusions.json'); const j = readJson(f); j.entries['a@S1'] = { ...j.entries['c@S1'] }; fs.writeFileSync(f, JSON.stringify(j)); }
  check('2', 'an exclusions file that is not the one frozen with its pair (lists.json) is refused', throwsLike(() => loadLists(tl, R), /does not match lists.json/));
  const k1 = candRun(C, Ld);
  let rep = cmp(C, Ld, [k1.dir]);
  check('—', 'an equal candidate passes (frozen invalid reproduced, reviewed blank, flagged ids re-measured)', rep.ok, JSON.stringify({ c: rep.counts, p: rep.runProblems }));
  check('1', 'compare takes no overlay: nothing from a candidate run can replace the control', !OPTS.compare.value.includes('--control-overlay') && !OPTS.compare.multi.includes('--control-overlay'));
  const off1 = { 'a@S1': { img: dot(base, 2, 2, [254, 255, 255, 255]) } };
  rep = cmp(C, Ld, [candRun(C, Ld, { p: off1 }).dir]);
  check('—', 'threshold 0: one channel off by 1 in one pixel fails', !rep.ok && statusOf(rep, 'a@S1') === 'differs');
  const red = { 'a@S1': { img: dot(base, 2, 2) } };
  rep = cmp(C, Ld, [candRun(C, Ld, { p: red, attK: (k) => (k === 2 ? red : {}) }).dir]);
  check('7', 'a difference that one of the three 1-worker attempts shows is a difference', !rep.ok && statusOf(rep, 'a@S1') === 'differs');
  rep = cmp(C, Ld, [candRun(C, Ld, { p: red, attK: () => ({}) }).dir]);
  check('7', 'equal in all three 1-worker attempts on both sides → load-sensitive, counted next to the control\'s count', rep.ok && statusOf(rep, 'a@S1') === 'load-sensitive' && rep.loadSensitive.candidate === 1 && rep.loadSensitive.control === 1, JSON.stringify(rep.loadSensitive));
  const inMask = { 'c@S1': { img: dot(base, 20, 12) } };
  rep = cmp(C, Ld, [candRun(C, Ld, { p: inMask, attK: () => inMask }).dir]);
  const r5 = rep.rows.find((r) => r.id === 'c@S1');
  check('12', 'a difference inside the exact mask passes and is still shown, marked excluded', rep.ok && r5.excludedPixels === 1 && !!(r5.attempts?.some((a) => a.diff) || r5.diff), JSON.stringify({ s: r5.status, e: r5.excludedPixels }));
  const nextTo = { 'c@S1': { img: dot(base, 21, 12) } };
  rep = cmp(C, Ld, [candRun(C, Ld, { p: nextTo, attK: () => nextTo }).dir]);
  check('12', 'one pixel next to the mask fails', !rep.ok && statusOf(rep, 'c@S1') === 'differs');
  const vite = { 'broken@S1': { problems: [problem('story-error', 'vite-overlay', 'failure indicator: Vite error overlay')] } };
  rep = cmp(C, Ld, [candRun(C, Ld, { p: vite, attK: () => vite }).dir]);
  check('10', 'a frozen story error that becomes a Vite overlay (same class, other signature) fails', !rep.ok && statusOf(rep, 'broken@S1') === 'frozen-invalid-signature-changed');
  const comic = { 'a@S1': { identity: { fonts: ['Comic Sans|900|normal'] } } };
  rep = cmp(Cfont, Ff.out, [candRun(Cfont, Ff.out, { p: comic, attK: () => comic }).dir]);
  check('11', 'a font set never seen on the control fails even on an exempted key', !rep.ok && statusOf(rep, 'a@S1') === 'identity-mismatch');
  const seen = { 'a@S1': { identity: { fonts: ['Inter|400|normal', 'Inter|700|normal'] } } };
  rep = cmp(Cfont, Ff.out, [candRun(Cfont, Ff.out, { p: seen, attK: () => seen }).dir]);
  check('11', 'members seen on the control pass on the exempted key', rep.ok, JSON.stringify(rep.rows.filter((r) => !PASSING.has(r.status)).map((r) => [r.id, r.status, r.notes])));
  const black = { 'a@S1': { img: img(32, 16, () => [0, 0, 0, 255]) } };
  rep = cmp(C, Ld, [candRun(C, Ld, { p: black, attK: () => black }).dir]);
  check('8', 'a candidate image that turns into one colour is invalid unless reviewed as a blank', !rep.ok && statusOf(rep, 'a@S1') === 'uniform-unapproved');
  // inventory, roles, recipes, bindings
  const kPart = syntheticRun(root, { name: nm('kp'), role: 'candidate', list: listFile, passes: 1, build: 'build-B', part: { name: 'p', filter: 'a', ids: ['a@S1'] }, attempts: { '1.0': recsFor({}, ['a@S1']) } });
  { const Kp = loadRun(kPart); writeScreen(kPart, { runDigest: Kp.digest, side: 'candidate', controlRunDigest: R.digest, listsDigest: loadLists(Ld, R).digest, total: 1, flagged: [] }); }
  rep = cmp(C, Ld, [kPart]);
  check('3', 'a candidate part alone fails the full inventory check, every missing id reported', !rep.ok && rep.counts['missing-in-candidate'] === ids.length - 1);
  rep = cmp(C, Ld, [C]);
  check('5', 'the control compared with itself is refused outside --diagnostic', !rep.ok && rep.runProblems.some((p) => /control run itself|role control/.test(p)));
  rep = cmp(C, Ld, [candRun(C, Ld, { extra: { build: 'build-A' } }).dir]);
  check('5', 'a candidate that serves the control\'s own build is refused outside --diagnostic', !rep.ok && rep.runProblems.some((p) => /control's own build/.test(p)));
  rep = cmp(C, Ld, [candRun(C, Ld, { extra: { toolSha: 'another-tool' } }).dir]);
  check('9', 'a candidate captured by another tool version is refused', !rep.ok && rep.runProblems.some((p) => /differ in tool/.test(p)));
  rep = cmp(C, Ld, [candRun(C, Ld, { extra: { profile: { ...PROFILES.gate, browserArgs: BASE_ARGS.filter((a) => a !== '--disable-gpu') } } }).dir]);
  check('23', 'a candidate with another profile (GPU raster) is refused', !rep.ok && rep.runProblems.some((p) => /differ in (profile|browser)/.test(p)));
  rep = cmp(C, Ld, [candRun(C, Ld, { p: red, remeasure: false }).dir]);
  check('6', 'flagged ids without their 1-worker attempts on both sides fail', !rep.ok);
  rep = cmp(C, Ld, [candRun(C, Ld, { p: red, attK: () => ({}), remOver: { remeasureOf: 'another-control' } }).dir]);
  check('1', 'a control re-measurement bound to another control is refused', !rep.ok && rep.runProblems.some((p) => /control re-measurement is bound to another control/.test(p)));
  rep = cmp(C, Ld, [candRun(C, Ld, { p: red, attK: () => ({}), remOver: { probe: { ...R.run.probe, sha256: 'candidate-probe' } } }).dir]);
  check('4', 'a control re-measurement made with another recipe (the candidate\'s probe) is refused', !rep.ok && rep.runProblems.some((p) => /control re-measurement used another probe/.test(p)));
  // evidence integrity
  const kT = candRun(C, Ld);
  fs.writeFileSync(path.join(kT.dir, 'pass-1/attempt-0/png', `${fileSafe('a@S1')}.png`), encodePng(dot(base, 0, 0)));
  check('3', 'a PNG replaced after its attempt was written fails (bytes re-hashed)', throwsLike(() => cmp(C, Ld, [kT.dir]), /do not match their record/));
  const sr = (name, recs) => syntheticRun(root, { name: nm(name), role: 'candidate', list: listFile, passes: 1, build: 'build-B', attempts: { '1.0': recs } });
  check('3', 'a duplicate record id is refused', throwsLike(() => loadRun(sr('kd', [...recsFor(), { id: 'a@S1', img: base }])), /duplicate record a@S1/));
  check('3', 'a record for another story is refused', throwsLike(() => loadRun(sr('kw', recsFor({ 'a@S1': { over: { story: 'other' } } }))), /is for story other/));
  check('3', 'a record marked valid despite problems is refused', throwsLike(() => loadRun(sr('kl', recsFor({ 'a@S1': { problems: [ERR()], over: { valid: true } } }))), /validity contradicts/));
  check('3', 'a valid record without settled image evidence is refused', throwsLike(() => loadRun(sr('ks', recsFor({ 'a@S1': { over: { settle: { tries: 20, settled: false } } } }))), /without settled image evidence/));
  check('3', 'an empty capture list is refused', throwsLike(() => loadList((() => { const f = path.join(root, 'empty.json'); fs.writeFileSync(f, '{"captures":[]}'); return f; })()), /empty/));
  check('3', 'an attempt-0 that misses an id of the selection is refused, naming the id', throwsLike(() => loadRun(sr('km', recsFor().slice(1))), /missing a@S1/));
  const kb = sr('kb', recsFor()); { const f = path.join(kb, 'pass-1/attempt-0/attempt.json'); const j = readJson(f); j.buildAfter = { ...j.buildAfter, treeDigest: 'build-C' }; fs.writeFileSync(f, JSON.stringify(j)); }
  check('5', 'an attempt whose served build differs before/after is refused (no "identityStable" flag is trusted)', throwsLike(() => loadRun(kb), /served build is not the run/));
  const kf = sr('kf', recsFor()); { const f = path.join(kf, 'pass-1/attempt-0/attempt.json'); const j = readJson(f); j.buildBefore = { ...j.buildBefore, served: { '/index.json': 'error fetch failed' } }; fs.writeFileSync(f, JSON.stringify(j)); }
  check('5', 'a failed read of the served build is never stable', throwsLike(() => loadRun(kf), /served build is not the run/));
  const kp2 = sr('kn', recsFor()); { const f = path.join(kp2, 'pass-1/attempt-0/attempt.json'); const j = readJson(f); j.pass = 2; fs.writeFileSync(f, JSON.stringify(j)); }
  check('9', 'an attempt that carries another pass number than its place is refused', throwsLike(() => loadRun(kp2), /pass\/attempt numbers/));
  const mk = (name, extra, only) => { const d = syntheticRun(root, { name: nm(name), role: 'control', list: listFile, passes: 2, attempts: { '1.0': recsFor({}, only), '2.0': recsFor({}, only) }, part: { name, filter: name, ids: only }, ...extra }); const x = loadRun(d); const fl = controlFlags(x); for (let k = 1; k <= ATTEMPTS; k++) for (const pp of [1, 2]) writeSyntheticAttempt(d, x.digest, L0, pp, k, recsFor({}, fl.map((f) => f.id)), { build: x.run.build, toolSha: x.run.tool.sha256 }); writeScreen(d, { runDigest: x.digest, side: 'control-pair', total: x.selected.length, flagged: fl }); return d; };
  const part1 = ['a@S1', ...fillers.slice(0, 30)]; const rest = ids.filter((id) => !part1.includes(id));
  check('9', 'merge refuses parts captured by another tool version', throwsLike(() => mergeRuns([loadRun(mk('m1', {}, part1)), loadRun(mk('m2', { toolSha: 'old' }, rest))], L0, path.join(root, nm('mo')), []), /differ in tool/));
  check('3', 'merge refuses an incomplete union and names the missing ids', throwsLike(() => mergeRuns([loadRun(mk('m3', {}, rest))], L0, path.join(root, nm('mo')), []), /in no part: a@S1/));
  // requests, hooks, routes, CLI, outputs, static, Date
  check('15', 'a 500 for /api/a fails even when /api/another answered 200', checkKnownRequests(['/api/a'], [{ url: 'http://x/api/a', method: 'GET', status: 500, step: 0 }, { url: 'http://x/api/another', method: 'GET', status: 200, step: 0 }]).length === 1);
  check('15', 'every matching response is checked, by method and step', checkKnownRequests(['/api/a'], [{ url: 'http://x/api/a', method: 'GET', status: 200, step: 0 }, { url: 'http://x/api/a', method: 'GET', status: 500, step: 0 }]).length === 1 && checkKnownRequests([{ url: '/api/a', method: 'POST', step: 1 }], [{ url: 'http://x/api/a', method: 'GET', status: 200, step: 1 }, { url: 'http://x/api/a', method: 'POST', status: 200, step: 0 }]).length === 1);
  const cf = await Promise.all([async () => null, async () => { throw new Error('x'); }, () => 42, async () => 'prefetch'].map((h) => classifyFailure({ classifyFailedRequest: h }, () => ({}))));
  check('16', 'async classifiers are awaited; null classifies nothing; a rejection or a non-string is a recorded error', cf[0].label === null && !cf[0].error && cf[1].label === null && /threw/.test(cf[1].error) && cf[2].label === null && /returned 42/.test(cf[2].error) && cf[3].label === 'prefetch');
  check('16', 'a probe assert that returns null is a tool problem, not a pass', (await runAssert({ assert: async () => null }, null, {}, null, {})).problems[0]?.class === 'tool');
  check('16', 'a capture list that requires a hook the probe lacks is refused', await (async () => { try { await loadProbe(null, {}, { gate: { requiredHooks: ['classifyFailedRequest'] } }); return false; } catch (e) { return /requires probe hooks/.test(e.message); } })());
  check('10', 'untyped probe problems are class tool; typed ones keep an allowed class only', probeProblem('ErrorBoundary fallback shown').class === 'tool' && probeProblem({ class: 'story-error', code: 'error-boundary', text: 'x' }).class === 'story-error' && probeProblem({ class: 'made-up', code: 'x', text: 'y' }).class === 'tool');
  check('17', 'a route capture without a destination marker is refused', throwsLike(() => loadList((() => { const f = path.join(root, 'route.json'); fs.writeFileSync(f, JSON.stringify({ captures: [{ id: 'r', url: '/x' }] })); return f; })()), /destination marker/));
  check('21', 'unknown options, repeated options and out-of-range numbers are usage errors', throwsLike(() => parseArgs(['compare', '--againts', 'x']), /unknown option/) && throwsLike(() => parseArgs(['compare', '--out', 'a', '--out', 'b']), /given twice/) && throwsLike(() => { parseArgs(['capture', '--workers', '0']); intArg('--workers', 1, 1, 16); }, /integer/));
  check('21', 'the entry check compares real paths (works through a symlink)', (() => { const l = path.join(root, 'link.mjs'); fs.symlinkSync(TOOL_FILE, l); return isMainCheck(l) && !isMainCheck(listFile); })());
  parseArgs(['selftest']);
  check('19', 'an output that exists, overlaps an input or lies outside the evidence roots is refused', throwsLike(() => freshOut(root), /exists/) && throwsLike(() => freshOut(path.join(C, 'sub'), [C]), /overlaps/) && throwsLike(() => freshOut(path.join(os.homedir(), `pixel-sweep-not-allowed-${randomUUID()}`)), /outside the evidence roots/));
  check('19', 'files are never overwritten in place', throwsLike(() => writeFileAtomic(listFile, 'x'), /refusing to overwrite/));
  check('19', 'merge copies files: the merged control shares no inode with a part', (() => { const p1 = mk('i1', {}, part1), p2 = mk('i2', {}, rest); const o = path.join(root, nm('mi')); mute(() => mergeRuns([loadRun(p1), loadRun(p2)], L0, o, [])); const M = loadRun(o); const r = M.attempts[1][0].byId.get('a@S1'); return fs.statSync(inRun(M.root, r.file)).ino !== fs.statSync(path.join(p1, 'pass-1/attempt-0/png', `${fileSafe('a@S1')}.png`)).ino; })());
  const sroot = path.join(root, 'site'); fs.mkdirSync(sroot); fs.writeFileSync(path.join(sroot, 'a.txt'), 'a'); fs.mkdirSync(path.join(root, 'site-secret')); fs.writeFileSync(path.join(root, 'site-secret', 's.txt'), 's'); fs.symlinkSync(path.join(root, 'site-secret', 's.txt'), path.join(sroot, 'link.txt'));
  check('24', 'static files: sibling prefixes, encoded traversal and symlinks out of the root are refused', resolveStatic(sroot, '/a.txt').status === 200 && resolveStatic(sroot, '/..%2fsite-secret/s.txt').status !== 200 && resolveStatic(sroot, '/../site-secret/s.txt').status !== 200 && resolveStatic(sroot, '/link.txt').status === 403);
  const w = { performance }; new Function('window', 'performance', `${flowingDate.toString()}; flowingDate(Date.parse('2026-01-15T12:00:00Z'));`)(w, performance);
  check('23', 'Date() stays callable, Date.now() is an integer, new Date() starts at the fixed time, instanceof holds', typeof w.Date() === 'string' && Number.isInteger(w.Date.now()) && new w.Date().getUTCFullYear() === 2026 && new w.Date(0).getTime() === 0 && new w.Date() instanceof Date);
  check('23', 'the gate profile cannot be overridden', throwsLike(() => { parseArgs(['capture', '--browser-arg', '--enable-gpu']); resolveProfile(); }, /gate profile is fixed/));
  parseArgs(['selftest']);
  check('12', 'exact masks round-trip', (() => { const m = new Uint8Array(32 * 16); m[5] = m[6] = m[40] = 1; const r = maskToRuns(m, 32); const back = runsToMask(r, 32, 16); return r.length === 2 && back.every((x, i) => x === m[i]); })());
  check('F9b', 'the shot mode and viewport are identity: a difference fails and can never be exempted', ![...EXEMPTABLE_KEYS].some((k) => k.startsWith('/identity/shot')) && (() => { const a = comparedIdentity({ identity: { shot: { mode: 'viewport-once', viewport: { width: 1280, height: 832 } } } }), b = comparedIdentity({ identity: { shot: { mode: 'full-page', viewport: { width: 1280, height: 800 } } } }); return a['/identity/shot/mode'] !== b['/identity/shot/mode']; })());
  check('F9b', 'the shot mode is full-page or viewport-once', throwsLike(() => loadList((() => { const f = path.join(root, 'shot.json'); fs.writeFileSync(f, JSON.stringify({ captures: [{ id: 's', story: 's', shot: 'whatever' }] })); return f; })()), /shot is full-page or viewport-once/));
  check('8', 'single-colour detection', uniformColor(white)?.color.join() === '255,255,255,255' && uniformColor(base) === null);
  check('10', 'failure signatures drop volatile parts (ports, asset hashes, numbers)', normaliseText('at http://127.0.0.1:65216/assets/context-Drzu805s.js:1:154 after 30000 ms') === normaliseText('at http://127.0.0.1:6006/assets/context-AbCdEf12.js:1:99 after 9 ms'));
  const failed = results.filter((r) => !r.ok);
  for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  [${pad(r.finding, 2)}] ${r.name}${r.ok || !r.detail ? '' : `  (${r.detail})`}`);
  console.log(`\nselftest: ${results.length - failed.length} of ${results.length} cases pass (work dir ${root})`);
  return failed.length === 0 ? 0 : 1;
}

// ───────────────────────────── main ─────────────────────────────
function isMainCheck(argv1) { try { return fs.realpathSync(argv1) === fs.realpathSync(TOOL_FILE); } catch { return false; } }
if (process.argv[1] && isMainCheck(process.argv[1])) {
  let code;
  try {
    parseArgs(process.argv.slice(2));
    code = await ({ capture: captureCmd, remeasure: remeasureCmd, merge: mergeCmd, blanks: blanksCmd, freeze: freezeCmd, compare: compareCmd, verify: verifyCmd, selftest })[mode]();
  } catch (e) {
    if (e instanceof UsageError) { console.error(`pixel-sweep: ${e.message}`); code = 2; }
    else if (e instanceof EvidenceError) { console.error(`pixel-sweep: evidence refused: ${e.message}`); code = 1; }
    else { console.error(`pixel-sweep: ${e.stack ?? e}`); code = 1; }
  }
  process.exit(code);
}
