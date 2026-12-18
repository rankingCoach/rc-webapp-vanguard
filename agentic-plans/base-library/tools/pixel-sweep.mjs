#!/usr/bin/env node
// Pixel gate (master plan 02 §4), schema pixel-sweep/2. Screenshots of a capture list with typed readiness and identity
// assertions, immutable attempts, a run manifest per run, lists frozen only by a successful freeze of a control run, and a
// threshold-0 comparison of a candidate against that control.
//
// One tool, three uses: Vanguard stories, rc-webapp stories, Dineful pages. Run it from the repository whose Playwright
// must be used (it resolves `playwright`, then `@playwright/test`, from the current directory). The full contract (capture
// list, probe module, run layout, lists, commands): pixel-sweep.README.md beside this file, or `--help`.
//
// The 2026-12-16 reviews (reviews/2026-12-16-m0-part2b-codex.md, reviews/m0-part2c-codex.md) are the reason for most of
// the structure below; the finding numbers are cited where a rule answers one (part 2c numbers where both exist).
//
// KNOWN LIMITS (README, "Known limits"): a consistent rewrite of a whole evidence chain (images, records, attempts and
// re-frozen lists) is caught only by `compare --expect-lists` and the build receipts; a receipt binds archive, install
// lock files and output tree but cannot prove the output was built from the archive; probe inputs are declared, not
// discovered (bare package imports and undeclared runtime reads are not seen); served bytes behind --base-url are
// checked for same-origin 200 responses only; client navigation is checked by a document nonce and a DOM mutation;
// CSS-animated images are refused, <video>/<canvas>/SMIL are left to the settle rule; page-blocked needs two probes.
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

  receipt   --root <build output dir> --archive <installed archive> [--install <install dir>] [--label <s>] --out <file>
            a build receipt, written right after the build; control and candidate runs need one (--build-receipt)
  capture   --role control|candidate|diagnostic --list <captures.json> --out <run dir> --build-receipt <receipt>
            (--static-dir <dir> | --base-url <url> --served-root <dir>) [--probe <module.mjs>] [--probe-opt k=v]...
            [--probe-options <file.json>] [--part <name> --filter <regex on id>] [--workers 1..16]
            [--build-id <s>] [--build-id-file <file>] [--expect-build <tree digest>] [--approved-origin <origin>]...
            [--profile gate|diagnostic] (diagnostic only: [--browser-arg <flag>]... [--fixed-time <iso>] [--timeout <ms>]
            [--capture-timeout <ms>] [--settle-tries <n>] [--settle-interval <ms>] [--block-external on|off])
            control:   --passes 2 [--remeasure]   two passes, screen record, and with --remeasure the 1-worker attempts
            candidate: --passes 1 --against <control run> --lists <freeze dir> (--control-static-dir <dir> |
                       --control-base-url <url> --control-served-root <dir>) --control-receipt <control's receipt>
                       screen against the control, then three 1-worker attempts on BOTH sides for every flagged id
                       (each side with its own recipe); --build-receipt is optional for --role diagnostic only
  remeasure --run <control run> (--static-dir <dir> | --base-url <url> --served-root <dir>) --build-receipt <receipt>
            the three 1-worker attempts of a control run's flagged ids, in a run of its own
  merge     --out <run dir> --list <captures.json> <part run>...      control parts → one control run (files copied)
  blanks    --run <control run> --out <proposal dir>                  single-colour captures, for a person to review
  freeze    --run <control run> --out <lists dir> --blank-control <reviewed file> (--previous-lists <lists dir> | --first-approval)
  compare   --control <control run> --candidate <candidate run>... --lists <lists dir> --out <report dir>
            [--expect-lists <lists.json sha256>] [--diagnostic]
  verify    --run <run> --list <captures.json> [--against <control run>]  does the run cover exactly its selection of the list?
                                                                      (a candidate run needs --against)
  selftest  [--out <dir>]                                              regression cases on synthetic runs (no browser)

Exit codes: 0 pass, 1 gate failure or refused evidence, 2 usage error, 3 a --diagnostic compare that found no
difference (never a gate pass; a diagnostic with differences exits 1).
`;

// ───────────────────────────── arguments (finding 21) ─────────────────────────────
const MODES = ['receipt', 'capture', 'remeasure', 'merge', 'blanks', 'freeze', 'compare', 'verify', 'selftest'];
const OPTS = {
  receipt: { value: ['--root', '--archive', '--install', '--label', '--out'], multi: [], bool: [] },
  capture: { value: ['--role', '--list', '--out', '--static-dir', '--base-url', '--served-root', '--probe', '--probe-options', '--part', '--filter', '--workers', '--passes', '--build-id', '--build-id-file', '--expect-build', '--profile', '--fixed-time', '--timeout', '--capture-timeout', '--settle-tries', '--settle-interval', '--block-external', '--against', '--lists', '--control-static-dir', '--control-base-url', '--control-served-root', '--build-receipt', '--control-receipt'], multi: ['--probe-opt', '--browser-arg', '--approved-origin'], bool: ['--remeasure'] },
  remeasure: { value: ['--run', '--static-dir', '--base-url', '--served-root', '--build-receipt'], multi: [], bool: [] },
  merge: { value: ['--out', '--list'], multi: [], bool: [], positional: true },
  blanks: { value: ['--run', '--out'], multi: [], bool: [] },
  freeze: { value: ['--run', '--out', '--blank-control', '--previous-lists'], multi: [], bool: ['--first-approval'] },
  compare: { value: ['--control', '--lists', '--out', '--expect-lists', '--policy'], multi: ['--candidate'], bool: ['--diagnostic'] },
  verify: { value: ['--run', '--list', '--against'], multi: [], bool: [] },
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
  return { root: base, files: Object.keys(files).length, digest: digestOf(files), map: files };
}

// ───────────────────────────── typed problems (finding 10) ─────────────────────────────
export const CLASSES = ['story-error', 'not-ready', 'busy', 'never-settles', 'page-blocked', 'renders-nothing', 'tool'];
export const FREEZABLE = new Set(['story-error', 'not-ready', 'busy', 'never-settles', 'page-blocked', 'renders-nothing']);
/** Volatile parts of a failure text are normalised: URLs lose origin (port) and asset hashes, long hex runs become
 * <hash>, source positions (:line:col) go. Every other digit stays: HTTP 404 is not 500, 3 is not 4 (finding 17). */
export function normaliseText(t) {
  return String(t).replace(/https?:\/\/[^\s)'"]+/g, (u) => { try { return new URL(u).pathname.replace(/-[A-Za-z0-9_]{8}(\.(m?js|css))/g, '-*$1').replace(/:\d+:\d+$/, ''); } catch { return u; } })
    .replace(/\b[0-9a-f]{12,}\b/gi, '<hash>').replace(/\s+/g, ' ').trim();
}
/** A typed problem. `sig` is the stable part of the text when the text carries measurements (pixel counts, timings, a
 * bounding box) that are evidence, not identity; the signature is always recomputed from code and sig/text, never read. */
export function problem(cls, code, text, sig = undefined) {
  if (!CLASSES.includes(cls)) { text = `${text} (unknown class ${cls})`; cls = 'tool'; }
  const p = { class: cls, code, text: String(text) }; if (sig !== undefined) p.sig = String(sig);
  p.signature = signatureText(p); return p;
}
const signatureText = (p) => `${p.code}:${normaliseText(p.sig ?? p.text)}`;
/** A probe problem: a typed object with an allowed class, or a plain string (class tool). */
function probeProblem(p) {
  if (p && typeof p === 'object' && typeof p.text === 'string' && typeof p.code === 'string') return problem(CLASSES.includes(p.class) ? p.class : 'tool', `probe:${p.code}`, p.text, typeof p.sig === 'string' ? p.sig : undefined);
  return problem('tool', 'probe:untyped', typeof p === 'string' ? p : JSON.stringify(p));
}
export function reasonClass(problems = []) {
  const cls = new Set(); for (const p of problems) cls.add(p && typeof p === 'object' && CLASSES.includes(p.class) ? p.class : 'tool');
  return [...cls].sort().join('+') || 'none';
}
const freezable = (cls) => cls !== 'none' && cls.split('+').every((c) => FREEZABLE.has(c));
/** The failure signature: every problem's recomputed signature, duplicates kept (two equal errors are not one). */
const signatureOf = (problems = []) => problems.map((p) => (p && typeof p === 'object' && typeof p.code === 'string' ? signatureText(p) : `untyped:${normaliseText(typeof p === 'string' ? p : JSON.stringify(p))}`)).sort();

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
    // a story capture is the story: it cannot point its expectation or its first navigation elsewhere (finding 14)
    if (c.story && (c.url || (c.expect?.story !== undefined && c.expect.story !== c.story) || c.expect?.url !== undefined || (c.steps ?? []).some((s) => s.goto || s.clientNavigate))) throw new UsageError(`capture ${c.id}: a story capture takes no url, expect.url, goto or clientNavigate, and expect.story (if given) must be its own story id (the story id decides what is rendered)`);
    if (!c.story && c.expect?.story !== undefined) throw new UsageError(`capture ${c.id}: expect.story is for story captures`);
    for (const m of c.mask ?? []) if (typeof m !== 'string') throw new UsageError(`capture ${c.id}: mask entries are selectors`);
    if (c.shot !== undefined && !['full-page', 'viewport-once'].includes(c.shot)) throw new UsageError(`capture ${c.id}: shot is full-page or viewport-once`);
    for (const r of c.requests ?? []) {
      const u = typeof r === 'string' ? r : r?.url;
      if (typeof u !== 'string' || !(u.startsWith('/') || /^https?:\/\//.test(u))) throw new UsageError(`capture ${c.id}: requests entries are a path (/api/x, exact) or an absolute URL, or { url, method?, status?, step? } (finding 22)`);
      const st = typeof r === 'object' ? r.status : undefined;
      if (st !== undefined && !(Number.isInteger(st) || (Array.isArray(st) && st.length && st.every(Number.isInteger)))) throw new UsageError(`capture ${c.id}: requests status is a number or a list of numbers`);
    }
    seen.add(c.id); specs[c.id] = digestOf(c);
  }
  if (gate.approvedMasks !== undefined && (typeof gate.approvedMasks !== 'object' || gate.approvedMasks === null || Object.values(gate.approvedMasks).some((v) => typeof v !== 'string' || !v))) throw new UsageError(`${file}: gate.approvedMasks maps each selector to the reason it is masked`);
  const inv = list.inventory; if (inv !== undefined && (typeof inv !== 'object' || inv === null || typeof inv.complete !== 'boolean' || typeof inv.kind !== 'string')) throw new UsageError(`${file}: inventory is { kind, complete, setups? }`);
  return { file: path.resolve(file), sha, gate, captures, byId: new Map(captures.map((c) => [c.id, c])), specs, meta: { ...list, captures: undefined } };
}

// ───────────────────────────── requests and hooks (findings 15, 16) ─────────────────────────────
/** Does a request URL hit a known-request entry? Exact (finding 22): a path entry matches the path (and the query when the
 * entry has one); an absolute entry also matches the origin. /api/a is never /api/another. */
export function requestMatches(reqUrl, entryUrl, origin = 'http://x') {
  let f, e; try { f = new URL(reqUrl); e = new URL(entryUrl, origin + '/'); } catch { return false; }
  if (/^https?:\/\//.test(entryUrl) && f.origin !== e.origin) return false;
  if (!/^https?:\/\//.test(entryUrl) && f.origin !== new URL(origin).origin) return false;
  return f.pathname === e.pathname && (!entryUrl.includes('?') || f.search === e.search);
}
/** Known requests: each entry { url (exact path or URL), method (GET), status (2xx; a number or a list), step } is matched
 * by step, method and URL; EVERY matching response must have an allowed status and none may have failed (finding 22). */
export function checkKnownRequests(requests, finished, failed = [], origin = 'http://x') {
  const out = [];
  for (const r of requests) {
    const e = typeof r === 'string' ? { url: r } : r; const method = (e.method ?? 'GET').toUpperCase();
    const hit = (f) => requestMatches(f.url, e.url, origin) && (f.method ?? 'GET').toUpperCase() === method && (e.step === undefined || f.step === e.step);
    const hits = finished.filter(hit); const fails = failed.filter(hit);
    const label = `${method} ${e.url}${e.step !== undefined ? ` (step ${e.step})` : ''}`;
    const allowed = e.status === undefined ? null : [e.status].flat();
    if (fails.length) out.push(problem('story-error', 'known-request-failed', `known request ${label} failed: ${[...new Set(fails.map((f) => f.failure))].join(', ')}`));
    if (!hits.length) { if (!fails.length) out.push(problem('not-ready', 'known-request-missing', `known request not completed: ${label}`)); continue; }
    const bad = hits.filter((f) => (allowed ? !allowed.includes(f.status) : !(f.status >= 200 && f.status < 300)));
    if (bad.length) out.push(problem('story-error', 'known-request-status', `known request ${label} answered ${[...new Set(bad.map((f) => f.status))].join(',')}, expected ${allowed ? allowed.join(' or ') : '2xx'}`));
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
const HOOKS = ['setup', 'context', 'page', 'assert', 'classifyFailedRequest', 'teardown', 'steps', 'inputs'];
const NO_INPUTS = { shared: {}, own: {}, sharedOptions: [], paths: {} };
/** Relative module specifiers a JS file imports (static, dynamic, re-exports). */
function relativeImports(file) {
  const src = fs.readFileSync(file, 'utf8'); const out = new Set();
  for (const m of src.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"])(\.{1,2}\/[^'"]+)\1/g)) out.add(path.resolve(path.dirname(file), m[2]));
  return [...out];
}
/** Loads a probe. Every hook it exports must be callable (finding 15: a null export is no hook); for a gate run it must
 * declare its inputs (inputs() hook), each declared file is hashed into the run's recipe, and every relative import of
 * the probe and of its declared modules must itself be declared. */
async function loadProbe(probePath, probeOptions, list, { gate = false } = {}) {
  if (!probePath) { if (list.gate.requiredHooks?.length) throw new UsageError(`the capture list requires probe hooks ${list.gate.requiredHooks.join(', ')} but no --probe was given`); return { probe: {}, probePath: null, probeSha: null, hooks: [], inputs: NO_INPUTS }; }
  const abs = fs.realpathSync(path.resolve(probePath)); const probeSha = sha256(fs.readFileSync(abs));
  const mod = await import(pathToFileURL(abs).href);
  const probe = { ...mod, ...(mod.default ?? {}) };
  for (const h of HOOKS) {
    if (!(h in probe)) continue;
    if (h === 'steps') { if (probe.steps === undefined) continue; if (!probe.steps || typeof probe.steps !== 'object') throw new UsageError(`probe ${abs}: steps must be an object of functions`); continue; }
    if (probe[h] !== undefined && typeof probe[h] !== 'function') throw new UsageError(`probe ${abs}: export ${h} is ${probe[h] === null ? 'null' : typeof probe[h]}, not a function (a hook is a function or absent)`);
  }
  const hooks = HOOKS.filter((h) => typeof probe[h] === 'function' || (h === 'steps' && probe.steps && typeof probe.steps === 'object'));
  for (const h of list.gate.requiredHooks ?? []) if (!hooks.includes(h)) throw new UsageError(`probe ${abs} lacks the hook ${h} that the capture list requires (gate.requiredHooks)`);
  let inputs = NO_INPUTS;
  if (probe.inputs) {
    const d = await probe.inputs({ options: probeOptions, list: list.meta });
    const bad = (x) => x !== undefined && (typeof x !== 'object' || x === null || Object.values(x).some((p) => typeof p !== 'string'));
    if (!d || typeof d !== 'object' || bad(d.shared) || bad(d.own) || (d.sharedOptions !== undefined && !(Array.isArray(d.sharedOptions) && d.sharedOptions.every((k) => typeof k === 'string')))) throw new UsageError(`probe ${abs}: inputs() must return { shared?: { name: file }, own?: { name: file }, sharedOptions?: [option names] }`);
    const shared = {}, own = {}, paths = {};
    for (const [kind, into] of [['shared', shared], ['own', own]]) for (const [name, f] of Object.entries(d[kind] ?? {})) {
      if (paths[name]) throw new UsageError(`probe ${abs}: input ${name} declared twice`);
      let real; try { real = fs.realpathSync(f); } catch { throw new UsageError(`probe ${abs}: declared input ${name} (${f}) does not exist`); }
      if (!fs.statSync(real).isFile()) throw new UsageError(`probe ${abs}: declared input ${name} (${f}) is not a file`);
      into[name] = sha256(fs.readFileSync(real)); paths[name] = real;
    }
    for (const k of d.sharedOptions ?? []) if (!(k in (probeOptions ?? {}))) throw new UsageError(`probe ${abs}: shared option ${k} is not set`);
    inputs = { shared, own, sharedOptions: [...new Set(d.sharedOptions ?? [])].sort(), paths };
  } else if (gate) throw new UsageError(`probe ${abs}: a control or candidate run needs a probe that declares its inputs (export inputs(); see the README, "Probe inputs")`);
  if (gate) {
    const declared = new Set([abs, ...Object.values(inputs.paths)]); const seen = new Set(); const queue = [abs];
    while (queue.length) {
      const f = queue.shift(); if (seen.has(f)) continue; seen.add(f);
      if (!/\.(m?js|cjs)$/.test(f)) continue;
      for (const imp of relativeImports(f)) { let real; try { real = fs.realpathSync(imp); } catch { throw new UsageError(`probe ${abs}: ${f} imports ${imp}, which does not exist`); } if (!declared.has(real)) throw new UsageError(`probe ${abs}: ${path.relative(path.dirname(abs), f) || path.basename(f)} imports ${real}, which inputs() does not declare (finding 15)`); queue.push(real); }
    }
  }
  return { probe, probePath: abs, probeSha, hooks, probeOptions, inputs };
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
  out.fontStatus = document.fonts.status;
  return out;
}
/** What must be equal before and after the settled pair (finding 13). */
const readinessView = (r) => ({ url: r.url, overlays: r.overlays, preparing: r.preparing, busy: r.busy, attributes: r.attributes, classes: r.classes, recorded: r.recorded, text: r.text, selector: r.selector, storybook: r.storybook ?? null, fonts: r.fonts, fontStatus: r.fontStatus });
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
/** A side: everything one capture needs that comes from that side's recipe. The probe's state is the side's own: a probe
 * module shared by both sides keeps what differs per side in the value setup returns, never in module globals. */
async function openSide({ list, probe, probeOptions, profile, staticDir, baseUrl, servedRoot, approvedOrigins = [], outDir }) {
  const state = probe.probe.setup ? await probe.probe.setup({ options: probeOptions, outDir, log }) : undefined;
  return { list, probe: probe.probe, probeMeta: probe, probeOptions, state, profile, staticDir: staticDir ? fs.realpathSync(staticDir) : null, baseUrl: staticDir ? STATIC_ORIGIN : baseUrl.replace(/\/$/, ''), servedRoot, approvedOrigins, treeMap: null };
}
/** Teardown that rejects or does not finish in 15 s is a failure of the run (finding 32): returns false. */
async function closeSide(side) {
  if (!side.probe.teardown) return true;
  try { const r = await withTimeout(Promise.resolve().then(() => side.probe.teardown({ state: side.state })).then(() => 'done'), 15000, 'timeout'); if (r !== 'done') { log('probe teardown did not finish in 15 s'); return false; } return true; } catch (e) { log('probe teardown failed:', e.message); return false; }
}

async function captureOne(browser, c, side, att) {
  const guard = { dead: false, context: null, page: null, generation: browser.generation }; const t0 = Date.now(); const limit = side.profile.captureTimeout;
  let timer;
  const hung = new Promise((ok) => { timer = setTimeout(() => ok('hung'), limit); });
  const work = captureInner(browser, c, side, att, guard).catch((e) => ({ ...baseRecord(c, side, att), valid: false, problems: [problem('tool', 'capture-threw', `capture threw: ${String(e?.message ?? e).split('\n')[0]}`)] }));
  let r = await Promise.race([work, hung]); clearTimeout(timer);
  if (r === 'hung') {
    guard.dead = true;
    // Who is stuck (finding 32)? The page is blamed only on positive evidence, read twice with the context still open:
    // the browser opens a fresh context while the page's main thread answers no script. A browser-wide pause, a page
    // that answers, or anything in between is a tool failure (never frozen).
    const look = () => Promise.all([guard.page ? withTimeout(guard.page.evaluate('1').then(() => true, () => null), 3000, false) : Promise.resolve(null), browser.responsive()]);
    const [alive1, ok1] = await look();
    const [alive2, ok2] = alive1 === false && ok1 ? await look() : [null, null];
    await withTimeout(guard.context?.close().catch(() => {}), 10000, null);
    // the abandoned work must end (its context is closed, so its pending calls reject); late work is a tool failure
    const drained = await withTimeout(work.then(() => true), 15000, false);
    const ps = [];
    if (!ok1 && !(await browser.responsive())) { log(`browser unresponsive after ${c.id}: relaunching`); await browser.recover(); ps.push(problem('tool', 'browser-unresponsive', `browser stopped answering during the capture (no result after ${limit} ms); relaunched`)); }
    else if (alive1 === false && ok1 && alive2 === false && ok2) ps.push(problem('page-blocked', 'page-blocked', `page blocked: no result after ${limit} ms; twice the page's main thread answered no script (3 s) while the browser opened a context`));
    else ps.push(problem('tool', 'capture-hung', `capture hung: no result after ${limit} ms (page answered: ${alive1}/${alive2}, browser answered: ${ok1}/${ok2}): not a page-specific stall`, 'capture hung: ambiguous stall'));
    if (!drained) ps.push(problem('tool', 'late-work', 'the abandoned capture did not end within 15 s after its context was closed'));
    r = { ...baseRecord(c, side, att), valid: false, problems: ps, ms: Date.now() - t0 };
  }
  if (guard.generation !== browser.generation && !r.problems.some((p) => p.code === 'browser-unresponsive')) {
    r = { ...r, valid: false, problems: [...r.problems, problem('tool', 'browser-relaunched', 'the browser was relaunched while this capture ran; its result is void')] };
  }
  r.valid = r.problems.length === 0;
  return r;
}
const baseRecord = (c, side, att) => ({ id: c.id, spec: side.list.specs[c.id], story: c.story ?? null, setup: c.setup ?? null, pass: att.pass, attempt: att.attempt, workers: att.workers });

/** Is this image animated? GIF with more than one frame, APNG (acTL before IDAT), animated WebP (ANIM chunk). Self-contained:
 * its source also runs in the page (finding 37: detection by content, never by URL suffix). */
function animatedKind(b) {
  const at = (i) => b[i]; const str = (i, n) => String.fromCharCode(...Array.from(b.subarray ? b.subarray(i, i + n) : b.slice(i, i + n)));
  if (b.length > 13 && str(0, 4) === 'GIF8') {
    let i = 13; if (at(10) & 0x80) i += 3 * (1 << ((at(10) & 7) + 1)); let frames = 0;
    while (i < b.length) {
      const t = at(i);
      if (t === 0x3b) break;
      if (t === 0x21) { i += 2; while (i < b.length && at(i)) i += at(i) + 1; i++; continue; }
      if (t === 0x2c) { frames++; if (frames > 1) return 'gif'; const f = at(i + 9); i += 10; if (f & 0x80) i += 3 * (1 << ((f & 7) + 1)); i++; while (i < b.length && at(i)) i += at(i) + 1; i++; continue; }
      return 'gif'; // unreadable structure: treated as animated (fail closed)
    }
    return null;
  }
  if (b.length > 16 && at(0) === 137 && str(1, 3) === 'PNG') {
    for (let i = 8; i + 8 <= b.length;) { const len = ((at(i) << 24) | (at(i + 1) << 16) | (at(i + 2) << 8) | at(i + 3)) >>> 0; const t = str(i + 4, 4); if (t === 'acTL') return 'apng'; if (t === 'IDAT' || t === 'IEND') return null; i += 12 + len; }
    return null;
  }
  if (b.length > 16 && str(0, 4) === 'RIFF' && str(8, 4) === 'WEBP') {
    for (let i = 12; i + 8 <= b.length;) { const t = str(i, 4); const len = at(i + 4) | (at(i + 5) << 8) | (at(i + 6) << 16) | (at(i + 7) << 24); if (t === 'ANIM' || (t === 'VP8X' && (at(i + 8) & 2))) return 'webp'; i += 8 + len + (len & 1); }
    return null;
  }
  return null;
}
/** In the page: every animated image is replaced by its first frame, decoded with createImageBitmap (frame 0, not the
 * frame on screen); animated images in CSS (elements and ::before/::after, data URLs included) cannot be frozen and are reported. */
async function freezeAnimated(animatedUrls, kind) {
  const known = new Set(animatedUrls); const out = { frozen: 0, failed: [], css: [] };
  const dataKind = (u) => { try { const m = /^data:([^;,]*)(;base64)?,(.*)$/s.exec(u); if (!m) return null; const s = m[2] ? atob(m[3]) : decodeURIComponent(m[3]); const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return kind(b); } catch { return 'unreadable'; } };
  const animated = (u) => !!u && (known.has(u) || (u.startsWith('data:') && !!dataKind(u)));
  const TYPES = { gif: 'image/gif', apng: 'image/png', webp: 'image/webp' };
  for (const img of Array.from(document.images)) {
    const src = img.currentSrc || img.src; if (!animated(src)) continue;
    try {
      const bytes = new Uint8Array(await (await fetch(src)).arrayBuffer()); const k = kind(bytes); if (!k) { out.failed.push(`${src.slice(0, 80)}: not animated when fetched again`); continue; }
      // createImageBitmap takes an animated image's default image, i.e. its first frame (HTML spec); it works on any origin
      // (ImageDecoder needs a secure context, which http://pixel-sweep.test is not)
      const image = await createImageBitmap(new Blob([bytes], { type: TYPES[k] }));
      const cv = document.createElement('canvas'); cv.width = image.width; cv.height = image.height; cv.getContext('2d').drawImage(image, 0, 0); image.close();
      if (img.parentElement?.tagName === 'PICTURE') for (const s of img.parentElement.querySelectorAll('source')) s.remove();
      img.removeAttribute('srcset'); img.src = cv.toDataURL('image/png'); await img.decode(); out.frozen++;
    } catch (e) { out.failed.push(`${src.slice(0, 80)}: ${String(e?.message ?? e)}`); }
  }
  for (const el of document.querySelectorAll('*')) for (const pseudo of [null, '::before', '::after']) {
    const cs = getComputedStyle(el, pseudo);
    for (const prop of ['backgroundImage', 'maskImage', 'borderImageSource', 'listStyleImage', 'content']) {
      const v = cs[prop]; if (!v || !v.includes('url(')) continue;
      for (const m of v.matchAll(/url\(\s*(['"]?)(.*?)\1\s*\)/g)) { let u = m[2]; try { u = new URL(u, document.baseURI).href; } catch { /* keep */ } if (animated(u)) out.css.push(`${el.tagName.toLowerCase()}${pseudo ?? ''} ${prop}: ${u.slice(0, 60)}`); }
    }
  }
  return out;
}
/** The tree path a same-origin URL maps to (index.html for directories), as treeManifest keys it. */
function treeKey(map, pathname) {
  let p; try { p = decodeURIComponent(pathname); } catch { return null; }
  p = path.posix.normalize('/' + p).slice(1);
  if (p === '' || p.endsWith('/')) return map[p + 'index.html'] ? p + 'index.html' : null;
  return map[p] ? p : map[p + '/index.html'] ? p + '/index.html' : null;
}

/** The class of a same-origin 200 response of a served build (--base-url): 'tree' when its bytes are the tree file at its
 * path; 'worker' when the browser reports that a service worker made it (Playwright's response.fromServiceWorker(), a
 * browser signal no header or page script can set) and its path is no tree file; null otherwise (served-not-tree). A
 * worker never stands in for a tree file: a tree path with other bytes is refused whoever made the response. */
export function servedClass(treeMap, pathname, bodySha, fromServiceWorker) {
  const k = treeKey(treeMap, pathname);
  if (k) return treeMap[k] === bodySha ? 'tree' : null;
  return fromServiceWorker === true ? 'worker' : null;
}
/** The registered service workers of a capture, each bound by bytes: a same-origin script whose served bytes are the tree
 * file at its path (fetched once per side and URL). Returns the problems (empty when every worker is a tree file). */
export async function workerProblems(side, urls, fetchBytes = async (u) => Buffer.from(await (await fetch(u)).arrayBuffer())) {
  const out = []; const origin = new URL(side.baseUrl).origin; side.workerScripts ??= new Map();
  for (const u of urls) {
    let url; try { url = new URL(u); } catch { out.push(`worker ${u}: not a URL`); continue; }
    if (url.origin !== origin) { out.push(`worker ${url.href}: not the served origin`); continue; }
    const k = treeKey(side.treeMap, url.pathname); if (!k) { out.push(`worker ${url.pathname}: not a tree file`); continue; }
    if (!side.workerScripts.has(u)) { try { side.workerScripts.set(u, sha256(await fetchBytes(u))); } catch (e) { side.workerScripts.set(u, `error ${e.message}`); } }
    if (side.workerScripts.get(u) !== side.treeMap[k]) out.push(`worker ${url.pathname}: the served script is not the tree's bytes`);
  }
  return out;
}

/** A request to the side's own host and port under another scheme (an http:// page asking https:// on its own host,
 * answered by its service worker) is recorded with a fixed marker for `scheme://host:port`: each side is served on its
 * own port, so the port never enters the compared identity; that the page asked it does. */
export const OWN = '<own>';
const escRe = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** A URL or text as recorded: the served origin removed (as before), the own host and port under another scheme marked. */
export function ownRelative(u, origin) {
  const o = new URL(origin); const re = new RegExp(`\\b([a-z][a-z0-9+.-]*):\\/\\/${escRe(o.host)}(?![\\w.:-])`, 'gi');
  return String(u).replace(origin, '').replace(re, (m, sc) => (`${sc.toLowerCase()}:` === o.protocol ? m : `${sc.toLowerCase()}://${OWN}`));
}
/** The key of a request's origin in `requests.external` (`h` a URL of another origin than the served one). */
export const externalKey = (h, origin) => (h.host === new URL(origin).host ? `${h.protocol}//${OWN}` : h.origin);

/** Fonts are evidence by path and query (a /font?w=400 and a /font?w=700 are two fonts; review narrow-a 22). */
export const fontKey = (u) => { const x = new URL(u); return x.pathname + x.search; };

async function captureInner(browser, c, side, att, guard) {
  const { probe, state, probeOptions, profile, baseUrl } = side;
  const t0 = Date.now(); const problems = []; const rec = { ...baseRecord(c, side, att), url: null, valid: false };
  const swallowed = []; const pending = new Set(); let step = -1; let lastNetEvent = Date.now(); let started = 0;
  const origin = new URL(baseUrl).origin; const approved = new Set([origin, ...side.approvedOrigins]);
  const reqs = { all: [], inflight: new Map(), openIgnored: new Map(), finished: [], failedAll: [], failed: [], classified: [], ignored: [], external: new Set(), fonts: new Map(), animated: new Set(), notTree: [], worker: new Set(), servedTree: 0, servedWorker: 0 };
  const ignored = (u) => (c.ignoreRequests ?? []).some((s) => u.includes(s));
  const track = (p) => { pending.add(p); p.finally(() => pending.delete(p)); };
  const live = () => { if (guard.dead) throw new Error('abandoned after the capture limit'); };
  let context = null;
  try {
    context = await browser.newContext({ viewport: c.viewport, deviceScaleFactor: 1, reducedMotion: 'reduce', colorScheme: c.colorScheme ?? 'light', locale: 'en-US', timezoneId: 'UTC' });
    guard.context = context; live();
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
    live(); if (probe.context) await probe.context({ context, capture: c, state, options: probeOptions });
    live(); const page = await context.newPage(); guard.page = page;
    const pageErrors = [];
    page.on('pageerror', (e) => pageErrors.push(ownRelative(pageErrorSignature(e.message), origin)));
    const netEvent = () => { lastNetEvent = Date.now(); };
    page.on('request', (r) => {
      netEvent(); const u = r.url(); if (/^(data|blob):/.test(u)) return;
      try { const h = new URL(u); if (h.origin !== origin) reqs.external.add(externalKey(h, origin)); } catch { /* ignore */ }
      if (ignored(u)) { reqs.ignored.push(`${r.method()} ${ownRelative(u, origin)}`); reqs.openIgnored.set(r, { url: u, method: r.method(), step, ignored: true }); return; }
      started++; const rq = { url: u, method: r.method(), step, t0: Date.now(), t1: null }; reqs.all.push(rq); reqs.inflight.set(r, rq);
    });
    page.on('requestfinished', (r) => {
      netEvent(); const info = reqs.inflight.get(r) ?? reqs.openIgnored.get(r); reqs.inflight.delete(r); reqs.openIgnored.delete(r); if (!info) return; info.t1 ??= Date.now();
      track((async () => {
        try {
          const resp = await r.response(); const status = resp?.status() ?? 0; reqs.finished.push({ ...info, status });
          const type = r.resourceType(); let body = null;
          const sameOrigin = new URL(info.url).origin === origin;
          if (resp && (type === 'font' || type === 'image' || (sameOrigin && !side.staticDir && status === 200))) body = await resp.body();
          if (body && type === 'font') reqs.fonts.set(fontKey(info.url), sha256(body));
          if (body && type === 'image' && animatedKind(body)) reqs.animated.add(info.url);
          // finding 13: what an external server serves must be the tree the run is bound to, byte for byte
          // service-worker stories (point SW): a worker-made response of a non-tree path is bound through the worker script,
          // which must itself be a tree file (checked at the end of the capture)
          if (body && sameOrigin && !side.staticDir && status === 200) {
            const pn = new URL(info.url).pathname; const cls = servedClass(side.treeMap, pn, sha256(body), resp.fromServiceWorker());
            if (cls === 'tree') reqs.servedTree++; else if (cls === 'worker') { reqs.servedWorker++; reqs.worker.add(`${info.method} ${pn}`); } else reqs.notTree.push(pn);
          }
        } catch (e) { swallowed.push(ownRelative(`response read ${info.url}: ${e.message}`, origin)); }
      })());
    });
    page.on('requestfailed', (r) => {
      netEvent(); const info = reqs.inflight.get(r) ?? reqs.openIgnored.get(r); reqs.inflight.delete(r); reqs.openIgnored.delete(r); if (!info) return; info.t1 ??= Date.now();
      const failure = r.failure()?.errorText ?? 'failed';
      reqs.failedAll.push({ ...info, failure });
      if (info.ignored) return;
      track((async () => {
        const res = await classifyFailure(probe, () => ({ url: info.url, method: r.method(), headers: r.headers(), failure, resourceType: r.resourceType(), isNavigationRequest: r.isNavigationRequest() }));
        if (res.error) swallowed.push(ownRelative(res.error, origin));
        if (res.label) reqs.classified.push(`${res.label} ${failure} ${ownRelative(info.url, origin)}`);
        else reqs.failed.push(`${failure} ${ownRelative(info.url, origin)}`);
      })());
    });
    live(); if (probe.page) await probe.page({ page, capture: c, state, options: probeOptions });
    const target = c.story ? `${baseUrl}/iframe.html?id=${encodeURIComponent(c.story)}&viewMode=story${c.globals ? `&globals=${c.globals}` : ''}${c.args ? `&args=${c.args}` : ''}` : c.url ? new URL(c.url, baseUrl + '/').href : null;
    rec.url = target;
    const steps = [...(c.steps ?? [])];
    if (target && !steps[0]?.goto) steps.unshift({ goto: target });
    for (let i = 0; i < steps.length; i++) { live(); step = i; const p = await runStep(page, steps[i], c, side); if (p) problems.push(p); }

    // readiness: Storybook render finished (only `finished`), no request in flight and no network event for 300 ms
    const deadline = Date.now() + profile.timeout; let failureOverlay = false;
    while (true) {
      live();
      const r = await page.evaluate(readPage, { overlays: FAILURE_OVERLAYS, preparing: PREPARING, busy: [], story: c.story });
      if (r.overlays.length) { failureOverlay = true; break; }
      const sbDone = !c.story || (r.storybook?.phase === 'finished' && !r.preparing.length) || ['errored', 'aborted'].includes(r.storybook?.phase);
      if (sbDone && reqs.inflight.size === 0 && Date.now() - lastNetEvent >= 300) break;
      if (Date.now() > deadline) { problems.push(problem('not-ready', 'not-ready', `not ready after ${profile.timeout} ms (storybook phase ${r.storybook?.phase ?? 'n/a'}${r.preparing.length ? ', preparing' : ''}, ${reqs.inflight.size} requests in flight)`, `not ready (storybook phase ${r.storybook?.phase ?? 'n/a'}${r.preparing.length ? ', preparing' : ''}${reqs.inflight.size ? ', requests in flight' : ''})`)); break; }
      await page.waitForTimeout(50);
    }
    await page.evaluate(() => document.fonts.ready.then(() => true));
    const d2 = Date.now() + 5000; while ((reqs.inflight.size || Date.now() - lastNetEvent < 300) && Date.now() < d2) await page.waitForTimeout(50);
    if (reqs.inflight.size) problems.push(problem('not-ready', 'late-requests', `${reqs.inflight.size} request(s) still in flight 5 s after fonts were ready`, 'requests still in flight 5 s after fonts were ready'));

    await page.evaluate(determinismInit, DETERMINISM_CSS);
    // animated images (by content, any URL, data URLs, CSS and pseudo-elements): first frame or refusal (finding 37)
    await withTimeout(Promise.allSettled([...pending]), 5000, null); live();
    const fz = await page.evaluate(`(${freezeAnimated.toString()})(${JSON.stringify([...reqs.animated])}, ${animatedKind.toString()})`);
    rec.animated = { frozen: fz.frozen, failed: fz.failed.length, css: fz.css.length };
    if (fz.failed.length || fz.css.length) problems.push(problem('tool', 'animation-not-frozen', `animated images not frozen to their first frame: ${[...fz.failed, ...fz.css].slice(0, 3).join('; ')}`, 'animated images not frozen'));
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
    const ex = { ...(c.expect ?? {}) }; if (c.story) ex.story = c.story;
    if (!c.story && ex.url === undefined) ex.url = intendedUrl(c, side);
    const readArgs = { expect: ex, record: c.record ?? [], overlays: FAILURE_OVERLAYS, preparing: PREPARING, busy: c.allowBusy ? [] : [...DEFAULT_BUSY, ...(c.busySelectors ?? [])], story: c.story };
    live(); const read1 = await page.evaluate(readPage, readArgs);
    // the probe sees the requests open at that moment (held-open requests of a loading story included), before any drain
    const openNow = () => [...reqs.inflight.values(), ...reqs.openIgnored.values()].map((x) => ({ url: x.url, method: x.method, step: x.step })).sort((a, b) => (a.url < b.url ? -1 : a.url > b.url ? 1 : 0));
    const assert1 = await runAssert(probe, page, c, state, probeOptions, openNow());
    problems.push(...assertionProblems(c, read1, ex, side, failureOverlay), ...assert1.problems);

    const shotOpts = { animations: 'disabled', caret: 'hide', scale: 'css', timeout: profile.timeout };
    if (c.mask?.length) shotOpts.mask = c.mask.map((m) => page.locator(m));
    const shoot = () => (c.region ? page.locator(c.region).first().screenshot(shotOpts) : page.screenshot({ ...shotOpts, fullPage: fullPage && shotMode === 'full-page' }));
    // pairStart: when the first shot of the accepted (equal) pair began; without a settled pair, the first shot
    let prevAt = Date.now(); const firstShotAt = prevAt; let pairStart = null;
    let prev = await shoot(), before = null, png = null; let tries = 1;
    while (tries < profile.settleTries) { live(); await page.waitForTimeout(profile.settleInterval); const curAt = Date.now(); const cur = await shoot(); tries++; if (cur.equals(prev)) { png = cur; pairStart = prevAt; break; } before = prev; prev = cur; prevAt = curAt; }
    rec.settle = { tries, settled: !!png };
    if (!png) {
      const last = { shots: [tries - 1, tries] };
      // the last two shots as a three-panel image, padded when their sizes differ (finding 36); no panel = tool failure
      try {
        const ia = decodePng(before), ib = decodePng(prev); const d = diffMask(ia, ib);
        if (!d) Object.assign(last, { sizeDiffers: true, sizes: [`${ia.width}x${ia.height}`, `${ib.width}x${ib.height}`] });
        else { let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1; for (let i = 0; i < d.mask.length; i++) if (d.mask[i]) { const x = i % d.width, y = (i / d.width) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } Object.assign(last, { pixels: d.count, bbox: [x0, y0, x1 - x0 + 1, y1 - y0 + 1] }); }
        const panel = encodePng(threePanel(ia, ib, d?.mask ?? null));
        live(); last.panel = `${att.dirRel}/png/${fileSafe(c.id)}.unsettled.png`; last.panelSha256 = sha256(panel); writeFileAtomic(path.join(att.dir, 'png', `${fileSafe(c.id)}.unsettled.png`), panel);
      } catch (e) { if (guard.dead) throw e; problems.push(problem('tool', 'panel-failed', `the last-change panel could not be written: ${e.message}`)); }
      rec.settle.lastChange = last;
      const where = last.bbox ? `; last two shots differ in ${last.pixels} px inside x ${last.bbox[0]}, y ${last.bbox[1]}, ${last.bbox[2]}×${last.bbox[3]}` : last.sizeDiffers ? `; last two shots differ in size (${last.sizes.join(' vs ')})` : '';
      problems.push(problem('never-settles', 'never-settles', `never settles: no two consecutive shots identical in ${tries} shots ${profile.settleInterval} ms apart${where}`, `never settles${last.sizeDiffers ? ' (size changes)' : ''}`));
      png = prev;
    }
    // readiness and probe identity read again after the settled pair: they must equal what was read before (finding 13)
    live(); const read2 = await page.evaluate(readPage, readArgs);
    const assert2 = await runAssert(probe, page, c, state, probeOptions, openNow());
    rec.openRequestsAtAssert = openNow();
    if (stableJson(readinessView(read1)) !== stableJson(readinessView(read2))) problems.push(problem('not-ready', 'changed-around-settle', `the page changed around the settled pair: ${diffKeys(readinessView(read1), readinessView(read2)).slice(0, 4).join(', ')}`));
    if (stableJson(assert1.identity) !== stableJson(assert2.identity)) problems.push(problem('not-ready', 'probe-identity-changed', `the probe identity changed around the settled pair: ${diffKeys(assert1.identity, assert2.identity).slice(0, 4).join(', ')}`));
    for (const p of assert2.problems) if (!problems.some((q) => q.signature === p.signature)) problems.push(p);

    // drain every response read and classification, including ones queued while draining (finding 22)
    const drainUntil = Date.now() + 10000; while (pending.size && Date.now() < drainUntil) await withTimeout(Promise.allSettled([...pending]), Math.max(1, drainUntil - Date.now()), null);
    if (pending.size) problems.push(problem('tool', 'pending-reads', `${pending.size} response read(s) still pending after 10 s`));
    // no request may be open when the accepted pair began, or start after that (an ignored request is the list's
    // explicit permission); requests that started and ended during earlier, unequal shots are what settling waits out.
    // Without a settled pair the first shot is the reference (finding 22). Event times are when the tool saw them, so a
    // request the page issued just before the pair can only count against the page, never for it.
    const ref = pairStart ?? firstShotAt;
    const active = reqs.all.filter((x) => x.t0 >= ref || x.t1 === null || x.t1 >= ref);
    rec.settle.activeRequests = active.length;
    if (active.length) problems.push(problem('not-ready', 'activity-during-settle', `${active.length} request(s) active during or after the accepted shots: ${active.slice(0, 3).map((x) => `${x.method} ${x.url.replace(origin, '')}`).join(', ')}`, 'requests active during or after the accepted shots'));
    if (reqs.inflight.size) problems.push(problem('not-ready', 'open-at-end', `${reqs.inflight.size} request(s) still open when the capture ended: ${[...reqs.inflight.values()].slice(0, 2).map((x) => `${x.method} ${x.url.replace(origin, '')}`).join(', ')}`, 'requests still open when the capture ended'));
    problems.push(...checkKnownRequests(c.requests ?? [], reqs.finished, reqs.failedAll, origin));
    const swUrls = side.staticDir ? [] : context.serviceWorkers().map((w) => w.url()).sort();
    if (!side.staticDir) rec.served = { tree: reqs.servedTree, worker: reqs.servedWorker, notTree: reqs.notTree.length, workers: swUrls.map((u) => { try { return new URL(u).pathname; } catch { return u; } }) };
    if (reqs.worker.size && !swUrls.length) problems.push(problem('tool', 'worker-unbound', `${reqs.servedWorker} response(s) made by a service worker, but no worker is registered`));
    { const wp = await workerProblems(side, swUrls); if (wp.length) problems.push(problem('tool', 'worker-not-tree', `service worker not bound to the build: ${wp.slice(0, 2).join('; ')}`)); }
    if (reqs.notTree.length) problems.push(problem('tool', 'served-not-tree', `${reqs.notTree.length} response(s) are not the bytes of the build tree: ${[...new Set(reqs.notTree)].slice(0, 3).join(', ')}`));
    if (swallowed.length) problems.push(problem('tool', 'swallowed-errors', `errors while reading the evidence: ${swallowed.slice(0, 3).join('; ')}`));
    if (pageErrors.length && !(c.expectPageErrors || (c.tags ?? []).includes('expects-page-errors'))) problems.push(problem('story-error', 'uncaught-page-error', `${pageErrors.length} uncaught page error(s): ${[...new Set(pageErrors)].slice(0, 2).join(' | ')}`, `uncaught page errors: ${[...pageErrors].sort().join(' | ')}`));

    const img = decodePng(png);
    live();
    rec.sha256 = sha256(png); rec.width = img.width; rec.height = img.height; rec.bytes = png.length;
    rec.uniform = uniformColor(img);
    rec.file = `${att.dirRel}/png/${fileSafe(c.id)}.png`; writeFileAtomic(path.join(att.dir, 'png', `${fileSafe(c.id)}.png`), png);
    rec.identity = { probe: assert2.identity, recorded: read2.recorded, storybook: read2.storybook ?? null, fonts: read2.fonts, shot: rec.shot };
    if (assert2.diagnostics !== undefined) rec.diagnostics = assert2.diagnostics;
    // fonts as path → body hash pairs, ignored font requests included (finding 22)
    rec.requests = { failed: [...reqs.failed].sort(), external: [...reqs.external].sort(), fonts: [...reqs.fonts.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)) };
    // which paths a worker made is identity: a path that is a tree file on one side and worker-made on the other differs
    if (reqs.worker.size) rec.requests.worker = [...reqs.worker].sort();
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
/** The URL a route capture must end at (finding 14): expect.url, else its last goto or client navigation, else its url;
 * path, query and fragment, exactly. */
function intendedUrl(c, side) {
  const last = [...(c.steps ?? [])].reverse().find((s) => s.goto || s.clientNavigate);
  const u = last?.clientNavigate ?? last?.goto ?? c.url; if (!u) return null;
  const x = new URL(u, side.baseUrl + '/'); return x.pathname + x.search + x.hash;
}
function assertionProblems(c, read, ex, side, failureOverlay) {
  const out = [];
  for (const code of read.overlays) { const o = FAILURE_OVERLAYS.find((x) => x[2] === code); out.push(problem(o[1], o[2], `failure indicator: ${o[3]}`)); }
  if (!failureOverlay && read.preparing.length) out.push(problem('not-ready', 'preparing', `Storybook still preparing (${read.preparing.join(', ')})`));
  for (const b of read.busy) out.push(problem('busy', 'busy', `busy indicator visible: ${b}`));
  if (read.fontStatus !== 'loaded') out.push(problem('not-ready', 'fonts-loading', `document fonts are ${read.fontStatus}`));
  if (c.story) {
    if (read.storybook?.id !== c.story) out.push(problem('tool', 'story-identity', `story identity: rendered ${read.storybook?.id ?? 'nothing'}, asked ${c.story}`));
    const ph = read.storybook?.phase;
    if (ph === 'errored' || ph === 'aborted') out.push(problem('story-error', `render-${ph}`, `story render ${ph}`));
    else if (ph !== 'finished' && !read.overlays.length) out.push(problem('not-ready', 'phase', `story render phase ${ph ?? 'none'}, not finished`));
  } else {
    let u; try { u = new URL(read.url); } catch { u = null; }
    const wantOrigin = new URL(side.baseUrl).origin;
    if (!u || !(u.origin === wantOrigin || side.approvedOrigins.includes(u.origin))) out.push(problem('tool', 'url-origin', `url origin ${u?.origin ?? read.url} is not approved`));
    const want = ex.url; const at = u ? u.pathname + u.search + (/#/.test(want ?? '') ? u.hash : '') : null;
    if (!want) out.push(problem('tool', 'url-identity', 'a route capture without an intended URL'));
    else if (at !== want) out.push(problem('tool', 'url-identity', `url identity: at ${at}, expected ${want}`));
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
    const want = new URL(s.goto, side.baseUrl + '/');
    const resp = await page.goto(want.href, { waitUntil: 'load', ...to });
    if (!resp) return problem('tool', 'navigation', `navigation to ${s.goto} returned no response`);
    if (!resp.ok()) return problem('story-error', 'navigation-status', `navigation to ${s.goto} answered ${resp.status()}`);
    // a redirect (HTTP or a script on load) ends somewhere else: the capture is not of the page asked for (finding 14)
    const at = new URL(page.url()); const chain = []; for (let q = resp.request().redirectedFrom(); q; q = q.redirectedFrom()) chain.push(q.url());
    if (chain.length || at.origin !== want.origin || at.pathname + at.search !== want.pathname + want.search) return problem('tool', 'redirected', `navigation to ${s.goto} ended at ${at.pathname + at.search}${chain.length ? ` after ${chain.length} redirect(s)` : ''}`);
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
    // a client navigation keeps the document: a nonce set before must still be there after, and the router must have
    // changed the content (finding 31: a hard reload or a history-only update proves nothing about leakage)
    const url = s.clientNavigate; const dest = new URL(url, side.baseUrl + '/'); const nonce = randomUUID();
    const how = await page.evaluate(([u, n]) => {
      window.__pixelSweepNonce = n; window.__pixelSweepMutations = 0;
      new MutationObserver((l) => { window.__pixelSweepMutations += l.length; }).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true });
      const a = document.querySelector(`a[href="${CSS.escape(u)}"]`); if (a) { a.click(); return 'link'; } if (window.next?.router?.push) { window.next.router.push(u); return 'next.router'; } return 'none';
    }, [url, nonce]);
    if (how === 'none') return problem('tool', 'history-only', `client navigation to ${url}: no link and no router; a history-only transition proves nothing (finding 17)`);
    await page.waitForURL((u) => u.origin === dest.origin && u.pathname + u.search === dest.pathname + dest.search, to);
    await page.waitForLoadState('load', to);
    const after = await page.evaluate(() => ({ nonce: window.__pixelSweepNonce ?? null, mutations: window.__pixelSweepMutations ?? 0 }));
    if (after.nonce !== nonce) return problem('tool', 'hard-navigation', `client navigation to ${url} (${how}) reloaded the document: not a client navigation`);
    if (!after.mutations) return problem('tool', 'history-only', `client navigation to ${url} (${how}) changed the URL but not the content`);
    return null;
  }
  if (s.probe) { const fn = side.probe.steps?.[s.probe]; if (typeof fn !== 'function') throw new Error(`probe has no step "${s.probe}"`); await fn({ page, capture: c, step: s, state: side.state, options: side.probeOptions }); return null; }
  throw new Error(`unknown step ${JSON.stringify(s)}`);
}

// ───────────────────────────── builds, receipts, manifests, attempts (findings 1, 3, 5, 9, 13) ─────────────────────────────
/** The build a side serves: the hashed tree of the root that is served (statically by the tool, or by an external server
 * whose root is --served-root), plus, for an external server, the bytes it served for the entry documents. Every response
 * of a capture is also checked against this tree (captureInner), so the tree is the code on screen (finding 13). */
/** A fetch that throws (no answer at all: a connection the server closed while this process was busy, measured with a
 * 5 s keep-alive and a 6 s synchronous pause: ECONNRESET) is tried again, up to SERVED_FETCH_TRIES in all, with a short
 * pause; the failed socket is discarded, so each try opens a new connection. An answer is never retried: its bytes are
 * judged as they are. Returns the response body or the last error, with every thrown try's reason. */
export const SERVED_FETCH_TRIES = 3; const SERVED_FETCH_PAUSE_MS = 250;
export async function fetchServed(url, { tries = SERVED_FETCH_TRIES, pause = SERVED_FETCH_PAUSE_MS } = {}) {
  const errors = [];
  for (let i = 1; i <= tries; i++) {
    try { const r = await fetch(url); return { status: r.status, ok: r.ok, body: Buffer.from(await r.arrayBuffer()), tries: i, errors }; } catch (e) {
      errors.push(`${e.message}${e.cause ? ` (${e.cause.code ?? e.cause.message ?? String(e.cause)})` : ''}`);
      if (i < tries) await new Promise((res) => setTimeout(res, pause));
    }
  }
  return { error: errors.at(-1), tries, errors };
}
async function servedBuild(side) {
  const root = side.staticDir ?? side.servedRoot; if (!root) throw new UsageError('--base-url needs --served-root (the directory that server serves)');
  const tree = treeManifest(root); side.treeMap = tree.map; const served = {}; const fetches = {};
  if (!side.staticDir) {
    for (const p of side.list.captures.some((c) => c.story) ? ['/index.json', '/iframe.html'] : ['/']) {
      // tries and the reason of every thrown try stay in the record, so a transient failure is visible and countable
      const f = await fetchServed(new URL(p, side.baseUrl + '/')); fetches[p] = { tries: f.tries, errors: f.errors };
      if (f.error) { served[p] = `error ${f.error}`; continue; }
      const disk = resolveStatic(root, p);
      served[p] = f.ok && disk.status === 200 && sha256(f.body) === sha256(fs.readFileSync(disk.file)) ? 'matches-tree' : `differs (HTTP ${f.status})`;
    }
  }
  return { treeDigest: tree.digest, files: tree.files, served, ...(side.staticDir ? {} : { fetches }) };
}
const buildOk = (b) => !!b && typeof b.treeDigest === 'string' && Object.values(b.served ?? {}).every((v) => v === 'matches-tree');

/** A build receipt binds one build of one side: the archive installed, the install's lock files, and the build output tree.
 * Written by `receipt` right after the build; each capture part checks it before and after every attempt. Two separate
 * builds have distinct receipts even when their trees are byte-identical (M0), so "the candidate is the control's build"
 * is decided by receipts, not by bytes (finding 13). */
export const RECEIPT_SCHEMA = 'pixel-sweep-receipt/1';
const LOCK_FILES = ['package.json', 'package-lock.json', 'pnpm-lock.yaml', 'yarn.lock', 'node_modules/.package-lock.json', 'node_modules/.modules.yaml'];
export function makeReceipt({ root, archive, install, label }) {
  const out = treeManifest(root); const inst = install ? fs.realpathSync(install) : null;
  const installFiles = {}; if (inst) for (const f of LOCK_FILES) if (fs.existsSync(path.join(inst, f))) installFiles[f] = sha256(fs.readFileSync(path.join(inst, f)));
  if (inst && !Object.keys(installFiles).length) throw new UsageError(`--install ${install} has none of ${LOCK_FILES.join(', ')}`);
  return { schema: RECEIPT_SCHEMA, receiptId: randomUUID(), created: new Date().toISOString(), label: label ?? null,
    archive: { path: path.resolve(archive), sha256: sha256(fs.readFileSync(archive)) }, install: inst ? { root: inst, files: installFiles } : null,
    output: { root: out.root, treeDigest: out.digest, files: out.files } };
}
export function loadReceipt(file) {
  if (!fs.existsSync(file)) throw new EvidenceError(`${file}: no such build receipt`);
  const r = readJson(file);
  if (r.schema !== RECEIPT_SCHEMA || !r.receiptId || !r.archive?.sha256 || !r.output?.root || !r.output?.treeDigest) throw new EvidenceError(`${file}: not a build receipt (${RECEIPT_SCHEMA})`);
  return { ...r, digest: sha256(fs.readFileSync(file)) };
}
/** The receipt still holds: same output root, same tree, archive and install files unchanged. */
function receiptHolds(rc, servedRoot, treeDigest) {
  const p = [];
  if (fs.realpathSync(servedRoot) !== rc.output.root) p.push(`served root ${fs.realpathSync(servedRoot)} is not the receipt's build output ${rc.output.root}`);
  if (treeDigest !== rc.output.treeDigest) p.push(`served tree ${treeDigest.slice(0, 12)} is not the receipt's ${rc.output.treeDigest.slice(0, 12)}`);
  if (!fs.existsSync(rc.archive.path) || sha256(fs.readFileSync(rc.archive.path)) !== rc.archive.sha256) p.push(`the receipt's archive ${rc.archive.path} changed or is gone`);
  if (rc.install) for (const [f, h] of Object.entries(rc.install.files)) { const fp = path.join(rc.install.root, f); if (!fs.existsSync(fp) || sha256(fs.readFileSync(fp)) !== h) p.push(`install file ${fp} changed since the receipt`); }
  return p;
}
async function receiptCmd() {
  need('--root', '--archive', '--out');
  const out = realOrNearest(args['--out']);
  if (fs.existsSync(out)) throw new UsageError(`--out ${args['--out']} exists; receipts are never overwritten`);
  if (!underEvidenceRoot(out)) throw new UsageError(`--out ${args['--out']} is outside the evidence roots`);
  for (const i of [args['--root'], args['--archive'], args['--install']].filter(Boolean)) { const r = realOrNearest(i); if (inside(out, r)) throw new UsageError(`--out ${args['--out']} lies inside the input ${i}`); }
  const rc = makeReceipt({ root: args['--root'], archive: args['--archive'], install: args['--install'], label: args['--label'] });
  writeJson(out, rc);
  console.log(`receipt ${rc.receiptId}: build ${rc.output.root} (tree ${rc.output.treeDigest.slice(0, 12)}, ${rc.output.files} files), archive ${rc.archive.sha256.slice(0, 12)} → ${out}`);
  return 0;
}

function runManifest({ role, list, part, probe, probeOptions, profile, pw, browserVersion, build, side, passes, receipt, inventory }) {
  return { schema: SCHEMA, kind: 'run', runId: randomUUID(), role, created: new Date().toISOString(), passes,
    tool: { sha256: TOOL_SHA }, probe: { path: probe.probePath, sha256: probe.probeSha, hooks: probe.hooks, options: probeOptions, inputs: probe.inputs },
    list: { path: list.file, sha256: list.sha, total: list.captures.length, inventory: list.meta.inventory ?? null }, part, inventory,
    profile, playwright: { package: pw.name, version: pw.version }, browser: { version: browserVersion, args: profile.browserArgs },
    approvedOrigins: [...side.approvedOrigins].sort(),
    build: { ...build, receipt: receipt ? { ...receipt, digest: undefined } : null, receiptDigest: receipt?.digest ?? null, buildId: args['--build-id'] ?? null, buildIdFile: args['--build-id-file'] ? path.resolve(args['--build-id-file']) : null, buildIdFileSha256: args['--build-id-file'] ? sha256(fs.readFileSync(args['--build-id-file'])) : null },
    served: side.staticDir ? { staticDir: side.staticDir, origin: STATIC_ORIGIN } : { baseUrl: side.baseUrl, servedRoot: path.resolve(side.servedRoot) } };
}
/** Captures ids with `workers` pages into a fresh attempt dir; returns the attempt record (written). The served build is
 * read before and after, and must still be the receipt's (finding 13). */
async function runAttempt(browser, side, runRoot, runDigest, { pass, attempt, workers, ids, kind, label, receipt = null, extra = {} }) {
  const dirRel = `pass-${pass}/attempt-${attempt}`; const dir = freshSub(path.join(runRoot, dirRel)); fs.mkdirSync(path.join(dir, 'png'));
  const before = await servedBuild(side); const t0 = Date.now(); const started = new Date().toISOString();
  if (receipt) { const p = receiptHolds(receipt, side.staticDir ?? side.servedRoot, before.treeDigest); if (p.length) throw new EvidenceError(`${label}: the build receipt does not hold before the attempt: ${p.join('; ')}`); }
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
  if (receipt) { const p = receiptHolds(receipt, side.staticDir ?? side.servedRoot, after.treeDigest); if (p.length) throw new EvidenceError(`${label}: the build receipt does not hold after the attempt: ${p.join('; ')}`); }
  const rec = { schema: SCHEMA, kind: 'attempt', runDigest, pass, attempt, workers, attemptKind: kind, ids, started, finished: new Date().toISOString(), wallMs: Date.now() - t0,
    tool: { sha256: TOOL_SHA }, buildBefore: before, buildAfter: after, receiptDigest: receipt?.digest ?? null, browserRelaunches: browser.relaunches, ...extra, records: results };
  // same-origin 200 responses of a served build, bound by bytes (tree) or through a tree-file service worker (worker)
  if (!side.staticDir) rec.served = results.reduce((t, r) => ({ tree: t.tree + (r.served?.tree ?? 0), worker: t.worker + (r.served?.worker ?? 0), notTree: t.notTree + (r.served?.notTree ?? 0), capturesWithWorker: t.capturesWithWorker + (r.served?.worker ? 1 : 0) }), { tree: 0, worker: 0, notTree: 0, capturesWithWorker: 0 });
  writeJson(path.join(dir, 'attempt.json'), rec);
  const inv = results.filter((r) => !r.valid).length; const uni = results.filter((r) => r.uniform).length;
  console.log(`${label}: ${results.length} captures, ${results.length - inv} valid, ${inv} invalid, ${uni} single-colour, ${(rec.wallMs / Math.max(1, results.length)).toFixed(1)} ms/capture (${workers} worker(s))${rec.served ? `; same-origin responses: ${rec.served.tree} bound by bytes, ${rec.served.worker} through a service worker (${rec.served.capturesWithWorker} captures), ${rec.served.notTree} not bound` : ''}`);
  return rec;
}

/** Loads and verifies a run: manifest, list, every attempt, every record, every PNG and panel against its recorded hash
 * (findings 3, 4, 5, 9, 36). Throws EvidenceError on anything mixed, missing or changed. */
export function loadRun(dir) {
  if (!fs.existsSync(dir)) throw new EvidenceError(`${dir}: no such run`);
  const root = fs.realpathSync(dir); const mf = path.join(root, 'run.json');
  if (!fs.existsSync(mf)) throw new EvidenceError(`${dir}: no run.json (not a ${SCHEMA} run)`);
  if (fs.existsSync(path.join(root, 'teardown-failed.json'))) throw new EvidenceError(`${dir}: the run's probe teardown failed (teardown-failed.json): its evidence is not published`);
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
    const names = fs.readdirSync(pd);
    for (const n of names) if (!/^attempt-\d+$/.test(n)) throw new EvidenceError(`${pd}: unexpected entry ${n}`);
    for (const name of names.sort((x, y) => Number(x.slice(8)) - Number(y.slice(8)))) {
      const a = readJson(path.join(pd, name, 'attempt.json')); const k = Number(name.slice(8)); const dirRel = `pass-${p}/${name}`;
      if (k > ATTEMPTS) throw new EvidenceError(`${pd}/${name}: more attempts than ${ATTEMPTS}`);
      if (a.schema !== SCHEMA || a.kind !== 'attempt') throw new EvidenceError(`${pd}/${name}: not an attempt`);
      if (a.runDigest !== digest) throw new EvidenceError(`${pd}/${name}: bound to another run (runDigest)`);
      if (a.pass !== p || a.attempt !== k) throw new EvidenceError(`${pd}/${name}: pass/attempt numbers do not match its place`);
      if (a.tool?.sha256 !== run.tool.sha256) throw new EvidenceError(`${pd}/${name}: captured by another tool version`);
      if (!buildOk(a.buildBefore) || !buildOk(a.buildAfter) || a.buildBefore.treeDigest !== run.build.treeDigest || a.buildAfter.treeDigest !== run.build.treeDigest) throw new EvidenceError(`${pd}/${name}: the served build is not the run's before or after the attempt`);
      if ((a.receiptDigest ?? null) !== (run.build.receiptDigest ?? null)) throw new EvidenceError(`${pd}/${name}: captured under another build receipt`);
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
        // every image and panel is re-read now, inside its own attempt (finding 4, 36)
        if (r.file) { if (!r.file.startsWith(`${dirRel}/png/`)) throw new EvidenceError(`${pd}/${name}: record ${r.id} points outside its attempt (${r.file})`); readVerified(inRun(root, r.file), r.sha256); }
        const lc = r.settle?.lastChange; if (lc?.panel) { if (!lc.panel.startsWith(`${dirRel}/png/`) || !lc.panelSha256) throw new EvidenceError(`${pd}/${name}: record ${r.id} has a panel outside its attempt or without a hash`); readVerified(inRun(root, lc.panel), lc.panelSha256); }
        if (!r.valid && r.problems.some((q) => q.code === 'never-settles') && !lc?.panel && !lc?.sizeDiffers && !lc?.error) throw new EvidenceError(`${pd}/${name}: never-settles record ${r.id} without its last-change panel`);
      }
      if (stableJson([...ids].sort()) !== stableJson([...a.ids].sort())) throw new EvidenceError(`${pd}/${name}: records do not match the attempt's ids`);
      attempts[p][k] = { ...a, dir: path.join(pd, name), digest: sha256(fs.readFileSync(path.join(pd, name, 'attempt.json'))), byId: new Map(a.records.map((r) => [r.id, r])) };
    }
    for (let k = 0; k < attempts[p].length; k++) if (!attempts[p][k] && !(run.remeasureOf && k === 0)) throw new EvidenceError(`${dir}: pass-${p} attempt-${k} missing (attempts are numbered without gaps)`);
    if (run.remeasureOf) {
      if (attempts[p][0]) throw new EvidenceError(`${dir}: a re-measurement run has no screen attempt`);
      for (let k = 1; k <= ATTEMPTS; k++) { const a = attempts[p][k]; if (!a) throw new EvidenceError(`${dir}: re-measurement attempt ${k} missing`); const d = inventoryDelta(selected, a.ids); if (d.missing.length || d.extra.length) throw new EvidenceError(`${dir}: re-measurement attempt ${k} covers other ids`); }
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
export const EXEMPTABLE_KEYS = new Set(['/identity/fonts', '/requests/fonts', '/requests/failed', '/requests/external']);
/** Raw difference between two records: the screen's flag criteria (pixels, size, identity, validity, uniformity). */
function rawDiff(rootA, a, rootB, b) {
  const reasons = [];
  if (!a || !b) return { reasons: ['missing'] };
  if (!a.valid || !b.valid) { if (a.valid !== b.valid || reasonClass(a.problems) !== reasonClass(b.problems) || stableJson(signatureOf(a.problems)) !== stableJson(signatureOf(b.problems))) reasons.push('validity'); else reasons.push(reasonClass(a.problems).split('+').includes('tool') ? 'invalid:tool' : 'invalid'); }
  const ka = comparedIdentity(a), kb = comparedIdentity(b); const keys = [...new Set([...Object.keys(ka), ...Object.keys(kb)])].filter((k) => ka[k] !== kb[k]);
  if (keys.length) reasons.push(`identity:${keys.slice(0, 3).join(',')}`);
  if (a.file && b.file) {
    // loadRun verified every image against its recorded hash; equal hashes are equal images
    if (a.sha256 !== b.sha256) { const ba = pngOfRec(rootA, a), bb = pngOfRec(rootB, b);
      if (!ba.equals(bb)) { const d = diffMask(decodePng(ba), decodePng(bb)); if (!d) reasons.push('size'); else if (d.count) reasons.push(`pixels:${d.count}`); } }
  } else if (a.file || b.file) reasons.push('image-missing');
  return { reasons };
}

// ───────────────────────────── screen records and re-measurement (findings 2, 4, 6, 7) ─────────────────────────────
/** The 5 % rule: a control pair that flags more than 5 % of the list disagrees with itself (void, capture again; no
 * override). A candidate screen is never void by count: its flags are differences from the control, and a broad stable
 * difference is a FAIL with its rows, not a void (point D). `broad` marks the same count on a candidate screen. */
export const screenVoid = (flagged, total) => flagged * 20 > total;
// a candidate's flags are always re-measured: the count protects no verdict there (every flagged id gets one-worker
// attempts on both sides, an unflagged id equals the control already), and per part it never fired (review narrow-a)
const candidateRemeasured = (flagged) => flagged > 0;
// no screen is void by count any more (C0, 2026-12-17: 662 disagreeing flags in 7,680 four-worker captures, 190 of 335
// re-measured ids equal and valid with one worker): every disagreeing flag is re-measured with one worker, and the 5 %
// limit applies to the authoritative outcome instead (the ids the freeze cannot judge, freezeLists). The count stays
// recorded (ruleCount, broad) as information.
const screenVoidFor = () => false;
export const ATTEMPTS = 3;
// ── confirmation of captures invalid the same way (point C) ──
// A flag whose only reason is `invalid` says: both looks are invalid with the same class and signature, the same compared
// identity and the same image (rawDiff), and the class is not `tool` (that is `invalid:tool`). Such a capture is not a
// difference; it is frozen (control) or matched against its frozen entry (candidate). It is confirmed by ONE one-worker
// attempt (pass 1, attempt 1), or by the screen itself when the screen ran with one worker; a confirmation that is not
// invalid the same way escalates to the full ATTEMPTS. Every other flag is re-measured in full, as before.
export const confirmable = (f) => f.reasons.length === 1 && f.reasons[0] === 'invalid';
/** The flags the 5 % rule counts: disagreements between the looks, not captures invalid the same way on both. */
export const ruleFlags = (flagged) => flagged.filter((f) => !confirmable(f));
const sameInvalid = (R, a, b) => { if (!a || !b) return false; const r = rawDiff(R.root, a, R.root, b).reasons; return r.length === 1 && r[0] === 'invalid'; };
const sortU = (xs) => [...new Set(xs)].sort();
/** The re-measurement plan of a run's flags, derived from the evidence only (a recorded plan is never trusted):
 *  first = the ids of pass 1 attempt 1 (full + confirm); escalated/confirmed/rest need that attempt (null before it);
 *  rest = the ids of every later attempt (control: pass 1 attempts 2.., pass 2 attempts 1..; candidate: attempts 2.. and
 *  the control re-measurement). */
export function planOf(R, flagged, oneWorker) {
  const conf = flagged.filter(confirmable).map((f) => f.id), full = sortU(flagged.filter((f) => !confirmable(f)).map((f) => f.id));
  const byScreen = oneWorker ? sortU(conf) : [], confirm = oneWorker ? [] : sortU(conf);
  const first = sortU([...full, ...confirm]); const a1 = R.attempts[1][1] ?? null;
  const escalated = a1 ? confirm.filter((id) => !sameInvalid(R, R.attempts[1][0].byId.get(id), a1.byId.get(id))) : (first.length ? null : []);
  return { full, confirm, byScreen, first, escalated, confirmed: escalated ? confirm.filter((id) => !escalated.includes(id)) : null, rest: escalated ? sortU([...full, ...escalated]) : null };
}
const screenWorkers = (R, passes) => passes.every((p) => R.attempts[p][0]?.workers === 1);
export const controlPlan = (R, flagged) => planOf(R, flagged, screenWorkers(R, [1, 2]));
export const candidatePlan = (K, flagged) => planOf(K, flagged, screenWorkers(K, [1]));
/** Every re-measurement attempt present covers exactly what the plan gives; a missing one leaves its ids not re-measured. */
function checkPlanCoverage(R, plan, passes) {
  for (const p of passes) for (let k = 1; k < R.attempts[p].length; k++) {
    const a = R.attempts[p][k]; if (!a) continue;
    const want = p === 1 && k === 1 ? plan.first : plan.rest;
    if (!want) throw new EvidenceError(`${R.root}: pass ${p} attempt ${k} exists before the confirmation attempt (pass 1 attempt 1)`);
    const d = inventoryDelta(want, a.ids);
    if (!want.length || d.missing.length || d.extra.length) throw new EvidenceError(`${R.root}: re-measurement pass ${p} attempt ${k} covers other ids than the plan derived from the evidence (missing ${d.missing.slice(0, 3).join(', ')}, extra ${d.extra.slice(0, 3).join(', ')})`);
  }
}
/** One-worker captures the plan costs (before escalation, the confirmations are assumed to confirm). */
export function remeasureSchedule(plan, side = 'control') {
  const rest = plan.rest ?? plan.full;
  const oneWorkerCaptures = plan.first.length + rest.length * (side === 'control' ? ATTEMPTS * 2 - 1 : ATTEMPTS - 1 + ATTEMPTS);
  return { oneWorkerCaptures, confirm: plan.confirm.length, byScreen: plan.byScreen.length, full: plan.full.length, escalated: plan.escalated?.length ?? null };
}
// The rule's total is the sweep's inventory (the list's size), for a whole run and for a part alike.
function writeScreen(root, rec) {
  const ruleTotal = readJson(path.join(root, 'run.json')).list.total; const n = rec.flagged.length; const rc = ruleFlags(rec.flagged).length;
  const cand = rec.side === 'candidate' ? { broad: screenVoid(rc, ruleTotal), remeasured: candidateRemeasured(n) } : { broad: screenVoid(rc, ruleTotal) };
  const confirm = rec.flagged.filter(confirmable).map((f) => f.id).sort();
  writeJson(path.join(root, 'screen.json'), { schema: SCHEMA, kind: 'screen', created: new Date().toISOString(), threshold: rec.side === 'candidate' ? 'never void by count; every flag re-measured (broad is information only)' : 'never void by count; every disagreeing flag re-measured with one worker (broad is information only); the 5 % limit is on the ids the freeze cannot judge', ...rec, ruleTotal, ruleCount: rc, confirm, void: screenVoidFor(rec.side, rc, ruleTotal), ...cand });
}
const flagKey = (flagged) => stableJson([...flagged].map((f) => [f.id, [...f.reasons].sort()]).sort((a, b) => (a[0] < b[0] ? -1 : 1)));
/** Reads a screen record; with `recompute`, the flags are derived again from the evidence and must be the recorded ones
 * (finding 4: recorded flags are never trusted). */
function loadScreen(R, recompute = null) {
  const f = path.join(R.root, 'screen.json'); if (!fs.existsSync(f)) throw new EvidenceError(`${R.root}: no screen record (a run without a completed screen is never final evidence)`);
  const s = readJson(f);
  if (s.schema !== SCHEMA || s.kind !== 'screen' || s.runDigest !== R.digest) throw new EvidenceError(`${R.root}: screen record bound to another run`);
  const side = R.run.role === 'candidate' ? 'candidate' : 'control-pair';
  if (!Array.isArray(s.flagged)) throw new EvidenceError(`${R.root}: screen record inconsistent`);
  const rc = ruleFlags(s.flagged).length;
  if (s.side !== side || s.ruleTotal !== R.run.list.total || s.ruleCount !== rc || stableJson(s.confirm) !== stableJson(s.flagged.filter(confirmable).map((f) => f.id).sort()) || s.void !== screenVoidFor(side, rc, s.ruleTotal) || s.total !== R.selected.length) throw new EvidenceError(`${R.root}: screen record inconsistent`);
  if (side === 'candidate' && (s.workers !== R.attempts[1][0].workers || s.broad !== screenVoid(rc, s.ruleTotal) || s.remeasured !== candidateRemeasured(s.flagged.length))) throw new EvidenceError(`${R.root}: candidate screen record inconsistent (workers, broad, remeasured)`);
  // a control pair's broad is information; checked when present (screens written before it was recorded have none)
  if (side === 'control-pair' && 'broad' in s && s.broad !== screenVoid(rc, s.ruleTotal)) throw new EvidenceError(`${R.root}: control screen record inconsistent (broad)`);
  const sel = new Set(R.selected); if (s.flagged.some((x) => !sel.has(x.id))) throw new EvidenceError(`${R.root}: screen flags ids outside the run`);
  if (recompute) { const again = recompute(); if (flagKey(again) !== flagKey(s.flagged)) throw new EvidenceError(`${R.root}: the recorded screen flags are not the ones the evidence gives (${again.length} derived, ${s.flagged.length} recorded)`); }
  if (s.void) throw new EvidenceError(`${R.root}: the screen is void (${rc} disagreeing flags, list of ${s.ruleTotal}): capture the run again`);
  return { ...s, sha256: sha256(fs.readFileSync(f)) };
}
/** Control pair: flags = raw differences between pass-1 and pass-2 attempt-0. */
function controlFlags(R) {
  const a = R.attempts[1][0], b = R.attempts[2][0]; const flagged = [];
  for (const id of R.selected) { const d = rawDiff(R.root, a.byId.get(id), R.root, b.byId.get(id)); if (d.reasons.length) flagged.push({ id, reasons: d.reasons }); }
  return flagged;
}
/** Candidate: flags = raw differences of attempt-0 against the control's final records. */
function candidateFlags(C, K, notJudged = new Set()) {
  const fin = controlFinal(C); const flagged = [];
  for (const id of K.selected) { if (notJudged.has(id)) continue; const d = rawDiff(C.root, fin.get(id), K.root, K.attempts[1][0].byId.get(id)); if (d.reasons.length) flagged.push({ id, reasons: d.reasons }); }
  return flagged;
}

// ───────────────────────────── recipes and inventories (findings 1, 14, 15) ─────────────────────────────
/** What must be equal between the two sides (shared) and, in addition, between the parts of one side (own). */
function recipeOf(R) {
  const p = R.run.probe; const inp = p.inputs ?? { shared: {}, own: {}, sharedOptions: [] };
  const sharedOptions = Object.fromEntries((inp.sharedOptions ?? []).map((k) => [k, p.options?.[k] ?? null]));
  return {
    shared: { tool: R.run.tool.sha256, probe: p.sha256, hooks: p.hooks, inputs: inp.shared, sharedOptionNames: inp.sharedOptions ?? [], sharedOptions, list: R.run.list.sha256, profile: R.run.profile, browser: R.run.browser, playwright: R.run.playwright.version, approvedOrigins: R.run.approvedOrigins ?? [] },
    own: { options: p.options ?? {}, inputs: inp.own, served: R.run.served, build: R.run.build.treeDigest, receipt: R.run.build.receiptDigest ?? null },
  };
}
/** Two runs of different sides: the shared recipe must be equal (finding 9, 15). */
function sameRecipe(A, B) {
  const a = recipeOf(A).shared, b = recipeOf(B).shared;
  for (const k of Object.keys(a)) if (stableJson(a[k]) !== stableJson(b[k])) throw new EvidenceError(`the two sides differ in ${k}: ${JSON.stringify(a[k])?.slice(0, 80)} vs ${JSON.stringify(b[k])?.slice(0, 80)}`);
}
/** Parts of one side: shared AND own recipe equal, one build, one receipt (finding 1, 15). */
function samePartRecipe(A, B) {
  sameRecipe(A, B);
  const a = recipeOf(A).own, b = recipeOf(B).own;
  for (const k of Object.keys(a)) if (stableJson(a[k]) !== stableJson(b[k])) throw new EvidenceError(`two parts of one side differ in ${k} (one side is one build with one recipe): ${JSON.stringify(a[k])?.slice(0, 80)} vs ${JSON.stringify(b[k])?.slice(0, 80)}`);
}
/** In a gate run a selector mask must be one the list approves, with its reason (finding 14); the approved masks are part
 * of the list (so of both sides' recipe) and shown in the report. */
export function checkMasks(list) { for (const c of list.captures) for (const m of c.mask ?? []) if (!list.gate.approvedMasks?.[m]) throw new UsageError(`capture ${c.id}: selector mask ${m} is not in gate.approvedMasks (finding 14)`); }
/** A gating list declares a complete inventory; for Storybook it is checked against the served index.json, so a sample, a
 * subset or a build with other stories never gates (finding 14). */
function checkInventory(list, side) {
  const inv = list.meta.inventory;
  if (!inv || inv.complete !== true) return { ok: false, problem: 'the capture list does not declare a complete inventory (inventory.complete: true): a sample or a subset never gates' };
  if (inv.kind === 'storybook-index') {
    const root = side.staticDir ?? side.servedRoot; const f = resolveStatic(root, '/index.json');
    if (f.status !== 200) return { ok: false, problem: 'inventory kind storybook-index, but the served build has no index.json' };
    const raw = fs.readFileSync(f.file); const idx = JSON.parse(raw.toString('utf8'));
    const stories = new Set(Object.values(idx.entries ?? idx.stories ?? {}).filter((e) => (e.type ?? 'story') === 'story').map((e) => e.id));
    const listed = new Set(list.captures.map((c) => c.story).filter(Boolean));
    const d = inventoryDelta([...stories], [...listed]);
    const setups = inv.setups ?? null; const pairs = new Set(list.captures.map((c) => `${c.story}@@${c.setup}`));
    const pairProblems = setups ? [...stories].flatMap((s) => setups.filter((u) => !pairs.has(`${s}@@${u}`)).map((u) => `${s}@${u}`)) : [];
    const ok = !d.missing.length && !d.extra.length && !pairProblems.length && (!setups || list.captures.length === stories.size * setups.length);
    return { ok, indexSha256: sha256(raw), stories: stories.size, missingFromList: d.missing.slice(0, 20), notInBuild: d.extra.slice(0, 20), missingPairs: pairProblems.slice(0, 20),
      problem: ok ? null : `the list's stories are not the build's: ${d.missing.length} in the build only, ${d.extra.length} in the list only, ${pairProblems.length} story × setup pairs missing` };
  }
  if (inv.kind === 'declared') return { ok: true, declared: true, count: list.captures.length };
  return { ok: false, problem: `unknown inventory kind ${inv.kind}` };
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
  const gate = role !== 'diagnostic';
  if (gate && !args['--build-receipt']) throw new UsageError(`a ${role} run needs --build-receipt (made by \`receipt\` right after the build; finding 13)`);
  const workers = intArg('--workers', 1, 1, 16);
  const profile = resolveProfile();
  if (gate && profile.name !== 'gate') throw new UsageError('control and candidate runs use the gate profile; use --role diagnostic for other profiles');
  const list = loadList(args['--list']);
  let ids = list.captures.map((c) => c.id); let part = null;
  if (args['--filter']) { let re; try { re = new RegExp(args['--filter']); } catch (e) { throw new UsageError(`--filter: ${e.message}`); } ids = ids.filter((id) => re.test(id)); if (!ids.length) throw new UsageError(`--filter ${args['--filter']} selects no capture (finding 3)`); part = { name: args['--part'], filter: args['--filter'], ids }; }
  if (gate) checkMasks(list);
  const receipt = args['--build-receipt'] ? loadReceipt(args['--build-receipt']) : null;
  const inputs = [args['--list'], args['--static-dir'], args['--served-root'], args['--probe'], args['--against'], args['--lists'], args['--control-static-dir'], args['--control-served-root'], args['--build-receipt']];
  const probeOptions = probeOptionsFromArgs();
  const probe = await loadProbe(args['--probe'], probeOptions, list, { gate });
  const out = freshOut(args['--out'], inputs);
  const pw = loadPlaywright();
  const browser = makeBrowser(pw, profile.browserArgs); await browser.start();
  let side = null, controlSide = null; let failed = false;
  try {
    side = await openSide({ list, probe, probeOptions, profile, staticDir: args['--static-dir'], baseUrl: args['--base-url'], servedRoot: args['--served-root'], approvedOrigins: args['--approved-origin'] ?? [], outDir: out });
    const build = await servedBuild(side);
    if (!buildOk(build)) throw new UsageError(`the server does not serve --served-root: ${JSON.stringify(build.served)}`);
    if (args['--expect-build'] && build.treeDigest !== args['--expect-build']) throw new UsageError(`served build ${build.treeDigest} is not --expect-build ${args['--expect-build']}`);
    if (receipt) { const p = receiptHolds(receipt, side.staticDir ?? side.servedRoot, build.treeDigest); if (p.length) throw new EvidenceError(`the build receipt does not hold: ${p.join('; ')}`); }
    const inventory = checkInventory(list, side);
    if (gate && !inventory.ok) throw new EvidenceError(`inventory: ${inventory.problem}`);
    const manifest = runManifest({ role, list, part, probe, probeOptions, profile, pw, browserVersion: browser.version(), build, side, passes, receipt, inventory });
    writeJson(path.join(out, 'run.json'), manifest); const runDigest = sha256(fs.readFileSync(path.join(out, 'run.json')));
    for (let p = 1; p <= passes; p++) await runAttempt(browser, side, out, runDigest, { pass: p, attempt: 0, workers, ids, kind: 'screen', label: `pass ${p}`, receipt });
    if (role === 'control') {
      const R = loadRun(out); const flagged = controlFlags(R);
      writeScreen(out, { runDigest: R.digest, side: 'control-pair', total: R.selected.length, flagged });
      const rc = ruleFlags(flagged).length; const broad = screenVoid(rc, R.run.list.total);
      console.log(`\nscreen (${workers} worker(s), control pair): ${flagged.length} of ${R.selected.length} flagged, ${flagged.length - rc} of them invalid the same way in both passes (confirmed, not re-measured in full), ${rc} disagreeing${broad ? ` (information: disagreeing × 20 > ${R.run.list.total}, the list's total; every one is re-measured with one worker)` : ''}`);
      if (args['--remeasure']) await remeasureControl(browser, side, R, flagged, receipt);
    }
    if (role === 'candidate') {
      const C = loadRun(args['--against']); if (C.run.role !== 'control') throw new EvidenceError('--against is not a control run');
      const L = loadLists(args['--lists'], C);
      const K = loadRun(out); sameRecipe(C, K);
      const flagged = candidateFlags(C, K, notJudgedIds(L));
      writeScreen(out, { runDigest: K.digest, side: 'candidate', controlRunDigest: C.digest, listsDigest: L.digest, total: K.selected.length, workers, flagged });
      const screenSha = sha256(fs.readFileSync(path.join(out, 'screen.json')));
      const rcK = ruleFlags(flagged).length;
      console.log(`\nscreen (${workers} worker(s), candidate against the control): ${flagged.length} of ${K.selected.length} flagged, ${flagged.length - rcK} of them invalid exactly like the control's frozen entry (confirmed on the candidate side only)`);
      if (flagged.length) {
        // point C: ids invalid exactly like the control's frozen entry are confirmed on the candidate side only, by one
        // one-worker attempt (none after a one-worker screen); the rest, and every confirmation that does not confirm,
        // get the full re-measurement on both sides
        let plan = candidatePlan(K, flagged);
        if (plan.first.length) { await runAttempt(browser, side, out, runDigest, { pass: 1, attempt: 1, workers: 1, ids: plan.first, kind: 'remeasure', label: `re-measure candidate 1/${ATTEMPTS} (${plan.full.length} full, ${plan.confirm.length} confirmation(s))`, receipt }); plan = candidatePlan(loadRun(out), flagged); }
        console.log(`confirmation: ${plan.byScreen.length} by the one-worker screen, ${plan.confirmed?.length ?? 0} by one one-worker attempt, ${plan.escalated?.length ?? 0} escalated; ${plan.rest?.length ?? 0} id(s) re-measured in full on both sides`);
        if (plan.rest?.length) {
        // the control is re-measured with ITS OWN recipe (list, probe, inputs, options, approved origins from its run.json),
        // on its own receipted build, into a run of its own bound to the control, THIS candidate run and its screen (finding 2, 4)
        const cList = loadList(C.run.list.path); const cProbe = await loadProbe(C.run.probe.path, C.run.probe.options, cList, { gate: true });
        if (cProbe.probeSha !== C.run.probe.sha256 || stableJson(cProbe.inputs) !== stableJson(C.run.probe.inputs)) throw new EvidenceError('the control probe or one of its declared inputs changed since the control run: capture the control again');
        if (!args['--control-receipt'] && C.run.build.receipt) throw new UsageError('a candidate run that re-measures the control needs --control-receipt (the control\'s build receipt)');
        const cReceipt = args['--control-receipt'] ? loadReceipt(args['--control-receipt']) : null;
        if (cReceipt && cReceipt.digest !== C.run.build.receiptDigest) throw new EvidenceError('--control-receipt is not the control run\'s receipt');
        controlSide = await openSide({ list: cList, probe: cProbe, probeOptions: C.run.probe.options, profile: C.run.profile, staticDir: args['--control-static-dir'], baseUrl: args['--control-base-url'], servedRoot: args['--control-served-root'], approvedOrigins: C.run.approvedOrigins ?? [], outDir: out });
        const cBuild = await servedBuild(controlSide);
        if (!buildOk(cBuild) || cBuild.treeDigest !== C.run.build.treeDigest) throw new EvidenceError(`the served control build ${cBuild.treeDigest} is not the control run's ${C.run.build.treeDigest}`);
        const remRoot = path.join(out, 'control-remeasure'); fs.mkdirSync(remRoot);
        writeJson(path.join(remRoot, 'run.json'), { ...C.run, kind: 'run', runId: randomUUID(), created: new Date().toISOString(), remeasureOf: C.digest, forCandidate: { runDigest: K.digest, screenSha256: screenSha }, flagged: plan.rest, passes: 1, part: { name: 'control-remeasure', filter: null, ids: plan.rest } });
        const remDigest = sha256(fs.readFileSync(path.join(remRoot, 'run.json')));
        for (let k = 1; k <= ATTEMPTS; k++) {
          if (k > 1) await runAttempt(browser, side, out, runDigest, { pass: 1, attempt: k, workers: 1, ids: plan.rest, kind: 'remeasure', label: `re-measure candidate ${k}/${ATTEMPTS}`, receipt });
          await runAttempt(browser, controlSide, remRoot, remDigest, { pass: 1, attempt: k, workers: 1, ids: plan.rest, kind: 'remeasure', label: `re-measure control ${k}/${ATTEMPTS}`, receipt: cReceipt });
        }
        }
      }
    }
  } finally {
    const t1 = side ? await closeSide(side) : true; const t2 = controlSide ? await closeSide(controlSide) : true;
    await browser.close();
    if (!t1 || !t2) { try { writeJson(path.join(out, 'teardown-failed.json'), { at: new Date().toISOString(), side: t1, control: t2 }); } catch { /* reported below */ } console.error('pixel-sweep: probe teardown failed: the run is not published (teardown-failed.json)'); failed = true; }
  }
  console.log(`run → ${out}`);
  return failed ? 1 : 0;
}

/** Control pair re-measurement (point C): pass 1 attempt 1 holds the full ids and the confirmations; the full ids and the
 * escalated confirmations then get the rest of ATTEMPTS one-worker attempts on both passes. */
async function remeasureControl(browser, side, R, flagged, receipt) {
  let plan = controlPlan(R, flagged);
  if (plan.first.length) { await runAttempt(browser, side, R.root, R.digest, { pass: 1, attempt: 1, workers: 1, ids: plan.first, kind: 'remeasure', label: `re-measure pass 1 1/${ATTEMPTS} (${plan.full.length} full, ${plan.confirm.length} confirmation(s))`, receipt }); plan = controlPlan(loadRun(R.root), flagged); }
  console.log(`confirmation: ${plan.byScreen.length} by the one-worker passes, ${plan.confirmed?.length ?? 0} by one one-worker attempt, ${plan.escalated?.length ?? 0} escalated; ${plan.rest?.length ?? 0} id(s) re-measured in full`);
  if (!plan.rest?.length) return;
  for (let k = 1; k <= ATTEMPTS; k++) for (const p of [1, 2]) if (!(p === 1 && k === 1)) await runAttempt(browser, side, R.root, R.digest, { pass: p, attempt: k, workers: 1, ids: plan.rest, kind: 'remeasure', label: `re-measure pass ${p} ${k}/${ATTEMPTS}`, receipt });
}
async function remeasureCmd() {
  need('--run');
  if (!!args['--static-dir'] === !!args['--base-url']) throw new UsageError('give exactly one of --static-dir and --base-url');
  const R = loadRun(args['--run']); if (R.run.role !== 'control') throw new UsageError('remeasure takes a control run');
  if (R.run.tool.sha256 !== TOOL_SHA) throw new EvidenceError('the tool changed since this run: capture the part again (nothing is refreshed selectively)');
  const s = loadScreen(R, () => controlFlags(R));
  if (R.attempts[1].length > 1 || R.attempts[2].length > 1) throw new EvidenceError('this run was re-measured already');
  const receipt = R.run.build.receipt ? loadReceipt(args['--build-receipt'] ?? '') : null;
  if (receipt && receipt.digest !== R.run.build.receiptDigest) throw new EvidenceError('--build-receipt is not the run\'s receipt');
  const list = loadList(R.run.list.path); const probe = await loadProbe(R.run.probe.path, R.run.probe.options, list, { gate: R.run.role !== 'diagnostic' });
  if (probe.probeSha !== R.run.probe.sha256 || stableJson(probe.inputs) !== stableJson(R.run.probe.inputs)) throw new EvidenceError('the probe or one of its declared inputs changed since this run: capture the part again');
  const pw = loadPlaywright(); if (pw.version !== R.run.playwright.version) throw new EvidenceError(`Playwright ${pw.version} is not the run's ${R.run.playwright.version}`);
  const browser = makeBrowser(pw, R.run.profile.browserArgs); await browser.start();
  let side; let ok = true;
  try {
    if (browser.version() !== R.run.browser.version) throw new EvidenceError(`browser ${browser.version()} is not the run's ${R.run.browser.version}`);
    side = await openSide({ list, probe, probeOptions: R.run.probe.options, profile: R.run.profile, staticDir: args['--static-dir'], baseUrl: args['--base-url'], servedRoot: args['--served-root'], approvedOrigins: R.run.approvedOrigins ?? [], outDir: R.root });
    const b = await servedBuild(side); if (!buildOk(b) || b.treeDigest !== R.run.build.treeDigest) throw new EvidenceError('the served build is not the run\'s');
    await remeasureControl(browser, side, R, s.flagged, receipt);
  } finally { if (side) ok = await closeSide(side); await browser.close(); }
  if (!ok) { writeJson(path.join(R.root, 'teardown-failed.json'), { at: new Date().toISOString() }); console.error('pixel-sweep: probe teardown failed: the run is not published'); return 1; }
  console.log(`re-measured ${s.flagged.length} flagged id(s) (${s.confirm.length} confirmable) → ${R.root}`);
  return 0;
}

// ───────────────────────────── final records ─────────────────────────────
/** Control verdict per id from immutable attempts, with the flags derived again: stable, load-sensitive (three equal
 * 1-worker attempts on both passes, the attempts covering exactly the flagged ids), or unstable. */
const VERDICTS = new WeakMap();
export function controlVerdicts(R) {
  if (VERDICTS.has(R)) return VERDICTS.get(R);
  const s = loadScreen(R, () => controlFlags(R)); const flagged = new Map(s.flagged.map((f) => [f.id, f]));
  // the plan is derived from the evidence; every attempt must cover exactly what it gives (point C)
  const plan = controlPlan(R, s.flagged); checkPlanCoverage(R, plan, [1, 2]);
  const byScreen = new Set(plan.byScreen), confirm = new Set(plan.confirm), escalated = new Set(plan.escalated ?? []);
  const out = new Map();
  for (const id of R.selected) {
    const a0 = R.attempts[1][0].byId.get(id), b0 = R.attempts[2][0].byId.get(id);
    if (!flagged.has(id)) { out.set(id, { kind: 'stable', final: a0, records: [a0, b0], authoritative: [a0, b0] }); continue; }
    // invalid the same way in two one-worker passes: confirmed by the screen itself
    if (byScreen.has(id)) { out.set(id, { kind: 'confirmed-invalid', confirmedBy: 'one-worker passes', final: a0, records: [a0, b0], authoritative: [a0, b0], screen: flagged.get(id).reasons }); continue; }
    if (confirm.has(id) && !escalated.has(id)) {
      const c1 = R.attempts[1][1]?.byId.get(id);
      if (!c1) { out.set(id, { kind: 'not-remeasured', final: a0, records: [a0, b0], authoritative: [] }); continue; }
      out.set(id, { kind: 'confirmed-invalid', confirmedBy: 'one one-worker attempt', final: c1, records: [a0, b0, c1], authoritative: [c1], screen: flagged.get(id).reasons }); continue;
    }
    const ones = [];
    for (let k = 1; k <= ATTEMPTS; k++) {
      const a = R.attempts[1][k]?.byId.get(id), b = R.attempts[2][k]?.byId.get(id);
      if (!a || !b) { out.set(id, { kind: 'not-remeasured', final: a0, records: [a0, b0], authoritative: [] }); break; }
      ones.push(a, b);
    }
    if (out.has(id)) continue;
    const first = ones[0];
    const allEqual = ones.every((r) => rawDiff(R.root, first, R.root, r).reasons.length === 0);
    const isTool = (r) => !r.valid && reasonClass(r.problems).split('+').includes('tool');
    out.set(id, { kind: allEqual ? 'load-sensitive' : 'unstable', final: first, records: [a0, b0, ...ones], authoritative: ones, screen: flagged.get(id).reasons, screenToolFailure: isTool(a0) || isTool(b0) });
  }
  VERDICTS.set(R, out);
  return out;
}
function controlFinal(R) { return new Map([...controlVerdicts(R)].map(([id, v]) => [id, v.final])); }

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
    try { samePartRecipe(parts[0], p); } catch (e) { problems.push(`${p.root}: ${e.message}`); }
    if (stableJson(p.run.inventory) !== stableJson(parts[0].run.inventory)) problems.push(`${p.root}: another inventory check`);
    try { const v = controlVerdicts(p); for (const [id, x] of v) if (x.kind === 'not-remeasured') problems.push(`${p.root}: ${id} flagged but not re-measured`); } catch (e) { problems.push(e.message); }
  }
  const seen = new Map(); for (const p of parts) for (const id of p.selected) { if (seen.has(id)) problems.push(`${id} in two parts`); seen.set(id, p); }
  const inv = inventoryDelta(list.captures.map((c) => c.id), [...seen.keys()]);
  if (inv.missing.length) problems.push(`${inv.missing.length} id(s) of the list in no part: ${inv.missing.slice(0, 5).join(', ')}`);
  if (inv.extra.length) problems.push(`${inv.extra.length} id(s) not in the list: ${inv.extra.slice(0, 5).join(', ')}`);
  if (problems.length) throw new EvidenceError(`merge refused:\n  ${problems.slice(0, 20).join('\n  ')}`);
  const screens = parts.map((p) => loadScreen(p, () => controlFlags(p)));
  const flaggedSum = screens.reduce((t, x) => t + ruleFlags(x.flagged).length, 0);
  // information only (the 5 % limit is on the ids the freeze cannot judge)
  console.log(`merge: the parts have ${flaggedSum} disagreeing flags together, list of ${list.captures.length}${screenVoid(flaggedSum, list.captures.length) ? ' (× 20 > the total: information only; every one was re-measured with one worker)' : ''}`);
  // one screen method for the merged run: the confirmation rule depends on whether the passes ran with one worker
  if (new Set(parts.map((p) => `${p.attempts[1][0].workers === 1}/${p.attempts[2][0].workers === 1}`)).size !== 1) throw new EvidenceError('merge refused: some parts screened with one worker and others in parallel (the confirmation rule differs)');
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
      // loadRun verified every image and panel of the part; they are copied (never linked) and re-pointed
      if (r.file) { const name = path.basename(r.file); fs.copyFileSync(inRun(p.root, r.file), path.join(dir, 'png', name), fs.constants.COPYFILE_EXCL); nr.file = `${dirRel}/png/${name}`; }
      if (r.settle?.lastChange?.panel) { const name = path.basename(r.settle.lastChange.panel); fs.copyFileSync(inRun(p.root, r.settle.lastChange.panel), path.join(dir, 'png', name), fs.constants.COPYFILE_EXCL); nr.settle = { ...r.settle, lastChange: { ...r.settle.lastChange, panel: `${dirRel}/png/${name}` } }; }
      records.push(nr); ids.push(r.id);
    } }
    const a0 = contributing[0].attempts[pass][k];
    writeJson(path.join(dir, 'attempt.json'), { schema: SCHEMA, kind: 'attempt', runDigest: digest, pass, attempt: k, workers: a0.workers, attemptKind: a0.attemptKind, ids, tool: { sha256: base.tool.sha256 },
      buildBefore: a0.buildBefore, buildAfter: a0.buildAfter, receiptDigest: a0.receiptDigest ?? null, started: contributing.map((p) => p.attempts[pass][k].started).sort()[0], finished: contributing.map((p) => p.attempts[pass][k].finished).sort().at(-1),
      wallMs: contributing.reduce((s, p) => s + p.attempts[pass][k].wallMs, 0), mergedFrom: contributing.map((p) => ({ runDigest: p.digest, attemptDigest: p.attempts[pass][k].digest, wallMs: p.attempts[pass][k].wallMs })), records });
  }
  writeScreen(out, { runDigest: digest, side: 'control-pair', total: list.captures.length, flagged: screens.flatMap((s) => s.flagged), parts: screens.map((s, i) => ({ runDigest: parts[i].digest, total: s.total, flagged: s.flagged.length })) });
  loadRun(out); // the merged run must read back with every check
  return { out, total: list.captures.length };
}

// ───────────────────────────── verify (for consumers) ─────────────────────────────
/** Does this run cover exactly its selection of this list, and is its screen complete and not void? (finding 4) */
async function verifyCmd() {
  need('--run', '--list');
  const list = loadList(args['--list']); const R = loadRun(args['--run']);
  const problems = [];
  if (R.run.list.sha256 !== list.sha) problems.push(`the run was captured from another list (run ${R.run.list.sha256.slice(0, 12)}, given ${list.sha.slice(0, 12)})`);
  const want = R.run.part ? R.run.part.ids : list.captures.map((c) => c.id);
  for (let p = 1; p <= R.run.passes; p++) {
    const a0 = R.attempts[p][0]; if (!a0) { problems.push(`pass ${p}: no screen attempt`); continue; }
    const d = inventoryDelta(want, a0.ids);
    if (d.missing.length) problems.push(`pass ${p}: missing ${d.missing.join(', ')}`);
    if (d.extra.length) problems.push(`pass ${p}: extra ${d.extra.join(', ')}`);
    for (const r of a0.records) if (list.specs[r.id] !== r.spec) problems.push(`pass ${p}: ${r.id} captured from another specification`);
  }
  if (R.run.role === 'candidate' && !args['--against']) throw new UsageError('verify of a candidate run needs --against <the control run> (its flags are derived against the control, never read)');
  try {
    if (R.run.role === 'control') { const v = controlVerdicts(R); const nr = [...v].filter(([, x]) => x.kind === 'not-remeasured'); if (nr.length) problems.push(`${nr.length} flagged id(s) not re-measured`); }
    else {
      // a candidate's screen and, for its flags, the three one-worker attempts and the control re-measurement (finding 4)
      // a candidate's flags are derived against its control, never read (review narrow-a 4)
      const C = loadRun(args['--against']);
      // the ids the control's lists do not judge, derived from the control (they need no blank list)
      const s = loadScreen(R, () => candidateFlags(C, R, new Set(Object.keys(freezeLists(C, { ids: {}, digest: null }).inconsistent))));
      if (s.controlRunDigest !== C.digest) problems.push('the candidate screen was made against another control');
      if (s.flagged.length) {
        const plan = candidatePlan(R, s.flagged); checkPlanCoverage(R, plan, [1]);
        if (plan.first.length && !R.attempts[1][1]) problems.push(`the ${plan.first.length} id(s) of the first re-measurement attempt were not re-measured`);
        if (plan.rest?.length) {
          for (let k = 2; k <= ATTEMPTS; k++) if (!R.attempts[1][k]) problems.push(`re-measurement attempt ${k} missing for ${plan.rest.length} id(s)`);
          const rem = loadRun(path.join(R.root, 'control-remeasure'));
          if (rem.run.forCandidate?.runDigest !== R.digest || rem.run.forCandidate?.screenSha256 !== s.sha256) problems.push('the control re-measurement is not this run\'s');
          if (stableJson([...rem.selected].sort()) !== stableJson(plan.rest)) problems.push('the control re-measurement covers other ids than the plan');
        } else if (fs.existsSync(path.join(R.root, 'control-remeasure'))) problems.push('a control re-measurement the plan does not call for');
      } else if (R.attempts[1].length > 1) problems.push('re-measurement attempts without a re-measured screen');
    }
  } catch (e) { problems.push(e.message); }
  console.log(`verify: ${R.root}: ${R.run.role}${R.run.part ? ` part ${R.run.part.name}` : ''}, ${R.selected.length} of ${list.captures.length} ids, ${R.run.passes} pass(es): ${problems.length ? 'MISMATCH' : 'covers its selection exactly; screen complete and not void'}`);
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
    howTo: 'a person reviews every image; the ids that are intended blanks are copied to a file { schema, reviewed: { by, at }, ids: { id: { color } } } given to freeze as --blank-control' });
  const rows = Object.entries(ids).map(([id, e]) => `<tr><td><code>${esc(id)}</code></td><td style="background:rgba(${e.color.join(',')});width:40px"></td><td>rgba(${e.color.join(', ')})</td><td><a href="${esc(path.relative(out, e.png))}">png</a></td></tr>`).join('\n');
  writeFileAtomic(path.join(out, 'blank-proposal.html'), `<!doctype html><meta charset="utf-8"><title>Blank captures</title><style>body{font:14px system-ui;padding:16px}td{padding:3px 8px;border-top:1px solid #ddd}</style><h1>Single-colour captures of the control (${Object.keys(ids).length})</h1><p>Each is valid only if a person lists it in the reviewed --blank-control file.</p><table>${rows}</table>\n`);
  console.log(`blanks: ${Object.keys(ids).length} single-colour valid capture(s) → ${out}/blank-proposal.html`);
  return 0;
}
const blankContent = (b) => ({ schema: b.schema, reviewed: b.reviewed, ids: b.ids });
export function loadBlanks(file) {
  if (!fs.existsSync(file)) throw new EvidenceError(`${file}: no such reviewed blank list`);
  const b = readJson(file);
  if (b.schema !== 'pixel-sweep-blanks/1' || b.proposal || !b.reviewed?.by || !b.reviewed?.at || typeof b.ids !== 'object' || b.ids === null) throw new EvidenceError(`${file}: not a reviewed blank list (schema pixel-sweep-blanks/1 with reviewed.by and reviewed.at, not a proposal)`);
  for (const [id, e] of Object.entries(b.ids)) if (!Array.isArray(e.color) || e.color.length !== 4 || !e.color.every((x) => Number.isInteger(x) && x >= 0 && x <= 255)) throw new EvidenceError(`${file}: ${id} without a valid colour`);
  return { ...blankContent(b), digest: digestOf(blankContent(b)) };
}
/** The judging policy of `compare` (a reviewed file, like the blank list): how rows on ids whose control is unstable and
 * rows whose control drifted are judged. The freeze and the lists do not change; without a policy compare is exact. */
export const POLICY_SCHEMA = 'pixel-sweep-policy/1';
const POLICY_KEYS = ['schema', 'reviewed', 'unstableOnControl', 'controlDrift', 'notJudgedLimitPercent'];
export function loadPolicy(file) {
  if (!fs.existsSync(file)) throw new EvidenceError(`${file}: no such policy file`);
  const raw = fs.readFileSync(file); let p; try { p = JSON.parse(raw); } catch (e) { throw new EvidenceError(`${file}: not JSON (${e.message})`); }
  const bad = [];
  if (!p || typeof p !== 'object' || Array.isArray(p)) bad.push('not an object');
  else {
    for (const k of Object.keys(p)) if (!POLICY_KEYS.includes(k)) bad.push(`unknown key ${k}`);
    for (const k of POLICY_KEYS) if (!(k in p)) bad.push(`missing ${k}`);
    if (p.schema !== POLICY_SCHEMA) bad.push(`schema must be ${POLICY_SCHEMA}`);
    const r = p.reviewed; if (!r || typeof r !== 'object' || Object.keys(r).some((k) => !['by', 'at'].includes(k)) || typeof r.by !== 'string' || !r.by.trim() || typeof r.at !== 'string' || !r.at.trim()) bad.push('reviewed must be { by, at }, both non-empty');
    if (!['exact', 'not-judged'].includes(p.unstableOnControl)) bad.push('unstableOnControl is "exact" or "not-judged"');
    if (!['refuse', 'not-judged'].includes(p.controlDrift)) bad.push('controlDrift is "refuse" or "not-judged"');
    if (typeof p.notJudgedLimitPercent !== 'number' || !Number.isFinite(p.notJudgedLimitPercent) || p.notJudgedLimitPercent <= 0 || p.notJudgedLimitPercent > 100) bad.push('notJudgedLimitPercent is a number above 0 and at most 100');
  }
  if (bad.length) throw new EvidenceError(`${file}: not a judging policy (${bad.join('; ')})`);
  return { path: path.resolve(file), sha256: sha256(raw), content: p };
}
const NOT_JUDGED = new Set(['not-judged', 'not-judged-unstable', 'not-judged-drift']);
const blankApproved = (blanks, r) => !!r.uniform && !!blanks.ids[r.id] && stableJson(blanks.ids[r.id].color) === stableJson(r.uniform.color);

// ───────────────────────────── freeze (findings 2, 3, 10, 11, 12, 16, 17) ─────────────────────────────
async function freezeCmd() {
  need('--run', '--out', '--blank-control');
  if (!!args['--previous-lists'] === !!args['--first-approval']) throw new UsageError('freeze needs exactly one of --previous-lists <the last approved lists> and --first-approval (finding 16)');
  const R = loadRun(args['--run']); const blanks = loadBlanks(args['--blank-control']);
  const prev = args['--previous-lists'] ? loadListsFile(args['--previous-lists']) : null;
  const res = freezeLists(R, blanks, prev);
  if (!res.ok) { console.log(`freeze REFUSED (nothing written):\n  ${res.problems.slice(0, 40).join('\n  ')}${res.problems.length > 40 ? `\n  … ${res.problems.length - 40} more` : ''}`); return 1; }
  const out = freshOut(args['--out'], [args['--run'], args['--blank-control'], args['--previous-lists']]);
  writeLists(out, res, R, blanks, { firstApproval: !prev, previous: prev ? prev.digest : null });
  console.log(`freeze: ${res.counts.excluded} exclusion(s) (masked area ${res.counts.maskedArea} px), ${res.counts.identityExempted} identity exemption(s), ${res.counts.invalidFrozen} frozen invalid, ${res.counts.blanks} reviewed blank(s), ${res.counts.loadSensitive} load-sensitive → ${out}`);
  return 0;
}
const IMAGELESS = new Set(['page-blocked']);
/** The frozen lists of a control run, derived only from its verified attempts. Run again at every compare (finding 4, 16). */
export function freezeLists(R, blanks, prev = null) {
  const problems = []; const exclusions = {}; const identity = {}; const invalid = {}; let loadSensitive = 0, screenToolFailures = 0, confirmedInvalid = 0;
  // ids whose authoritative control captures disagree in a way no list can describe: recorded, never judged (C0, 2026-12-17)
  const inconsistent = {};
  const notJudged = (id, v, kind, text, recs) => { delete exclusions[id]; delete identity[id]; inconsistent[id] = { story: v.final.story, setup: v.final.setup, kind, problem: text, captures: recs.map((r) => ({ pass: r.pass, attempt: r.attempt, valid: r.valid, class: r.valid ? null : reasonClass(r.problems), sha256: r.sha256 ?? null })) }; };
  if (R.run.role !== 'control') problems.push(`role ${R.run.role}: only a control run is frozen`);
  if (R.run.passes !== 2) problems.push('a freeze needs two passes');
  if (R.attempts[1]?.[0]?.started === R.attempts[2]?.[0]?.started || R.attempts[1]?.[0]?.dir === R.attempts[2]?.[0]?.dir) problems.push('the two passes are not distinct');
  const full = R.list.captures.map((c) => c.id); const inv = inventoryDelta(full, R.selected);
  if (inv.missing.length) problems.push(`the run covers a part only (${inv.missing.length} id(s) of the list missing): merge the parts first`);
  if (!R.run.build.receipt) problems.push('the control run has no build receipt');
  let verdicts = new Map(); try { verdicts = controlVerdicts(R); } catch (e) { problems.push(e.message); }
  for (const [id, v] of verdicts) {
    if (v.kind === 'not-remeasured') { problems.push(`${id}: flagged by the screen but not re-measured`); continue; }
    // a screen tool failure is no measurement: the clean one-worker attempts decide, and it is counted, never as load-sensitive
    if (v.screenToolFailure) screenToolFailures++; else if (v.kind === 'load-sensitive') loadSensitive++;
    if (v.kind === 'confirmed-invalid') confirmedInvalid++;
    // the authoritative records: both passes when the screen agreed, the one-worker attempts when it flagged (finding 16)
    const recs = v.authoritative;
    // tool reasons: in every authoritative capture a harness defect (fix it, never freeze); in some only, an entry of its own
    const tools = recs.filter((r) => !r.valid && reasonClass(r.problems).split('+').includes('tool')).length;
    if (tools === recs.length) { problems.push(`${id}: invalid for a tool reason in every control capture (${recs[0].problems.map((p) => p.text).join(' | ')}): fix it, never freeze`); continue; }
    if (tools) { notJudged(id, v, 'partly-tool', `invalid for a tool reason in some control captures only (${recs.map((r) => (r.valid ? 'valid' : reasonClass(r.problems))).join(', ')})`, recs); continue; }
    const allInvalid = recs.every((r) => !r.valid), anyInvalid = recs.some((r) => !r.valid);
    if (anyInvalid && !allInvalid) { const t = `invalid in some control captures only (${recs.map((r) => (r.valid ? 'valid' : reasonClass(r.problems))).join(', ')})`; notJudged(id, v, 'partly-invalid', t, recs); continue; }
    if (allInvalid) {
      const cls = new Set(recs.map((r) => reasonClass(r.problems))), sig = new Set(recs.map((r) => stableJson(signatureOf(r.problems))));
      if (cls.size !== 1 || sig.size !== 1) { const t = 'invalid with different classes or failure signatures across the control captures'; notJudged(id, v, 'invalid-mixed', t, recs); continue; }
      const c = [...cls][0]; if (!freezable(c)) { problems.push(`${id}: invalid for a tool reason (${recs[0].problems.map((p) => p.text).join(' | ')}): fix it, never freeze`); continue; }
      const idents = new Set(recs.map((r) => stableJson(comparedIdentity(r))));
      if (idents.size !== 1) { notJudged(id, v, 'invalid-identity-differs', 'frozen invalid, but its identity (identity, requests, page errors) differs between the control captures', recs); continue; }
      const entry = { story: v.final.story, setup: v.final.setup, class: c, signature: signatureOf(v.final.problems), reason: v.final.problems.map((p) => p.text).join(' | '), identity: comparedIdentity(v.final), image: null };
      if (c.split('+').some((x) => IMAGELESS.has(x))) {
        if (recs.some((r) => r.file)) { notJudged(id, v, 'image-presence-differs', `${c} with an image in some control captures`, recs); continue; }
      } else {
        if (recs.some((r) => !r.file)) { notJudged(id, v, 'image-presence-differs', `frozen invalid (${c}) without an image in every control capture`, recs); continue; }
        const imgs = recs.map((r) => decodePng(pngOfRec(R.root, r)));
        if (new Set(imgs.map((i) => `${i.width}x${i.height}`)).size !== 1) { notJudged(id, v, 'size-changes', 'frozen invalid, image size changes between control captures', recs); continue; }
        if (c.split('+').includes('never-settles')) {
          // a page that never settles is compared outside the pixels that changed between the control captures
          const m = new Uint8Array(imgs[0].width * imgs[0].height); let n = 0;
          for (const im of imgs.slice(1)) { const d = diffMask(imgs[0], im); for (let p = 0; p < m.length; p++) if (d.mask[p] && !m[p]) { m[p] = 1; n++; } }
          entry.image = { sha256: v.final.sha256, width: imgs[0].width, height: imgs[0].height, movingArea: n, movingRuns: maskToRuns(m, imgs[0].width) };
        } else {
          if (new Set(recs.map((r) => r.sha256)).size !== 1) { notJudged(id, v, 'invalid-image-differs', `frozen invalid (${c}), but its image differs between the control captures`, recs); continue; }
          entry.image = { sha256: v.final.sha256, width: imgs[0].width, height: imgs[0].height, movingArea: 0, movingRuns: [] };
        }
      }
      entry.png = v.final.file ? inRun(R.root, v.final.file) : null;
      entry.lastChange = v.final.settle?.lastChange ? { ...v.final.settle.lastChange, panel: v.final.settle.lastChange.panel ? inRun(R.root, v.final.settle.lastChange.panel) : null } : null;
      invalid[id] = entry; continue;
    }
    for (const r of recs) if (r.uniform && !blankApproved(blanks, r)) { problems.push(`${id}: single-colour image rgba(${r.uniform.color.join(',')}) not in the reviewed blank list`); break; }
    if (v.kind === 'stable' || v.kind === 'load-sensitive') continue;
    // unstable: the exact set of pixels that differed between the one-worker control captures (no screen outliers)
    const imgs = recs.map((r) => decodePng(pngOfRec(R.root, r)));
    if (new Set(imgs.map((i) => `${i.width}x${i.height}`)).size !== 1) { notJudged(id, v, 'size-changes', 'the control image size changes between captures: cannot be frozen', recs); continue; }
    const m = new Uint8Array(imgs[0].width * imgs[0].height); let n = 0;
    for (const im of imgs.slice(1)) { const d = diffMask(imgs[0], im); for (let p = 0; p < m.length; p++) if (d.mask[p] && !m[p]) { m[p] = 1; n++; } }
    if (n) exclusions[id] = { story: v.final.story, setup: v.final.setup, width: imgs[0].width, height: imgs[0].height, area: n, runs: maskToRuns(m, imgs[0].width) };
    // identity: the exempted keys that vary, as whole tuples of the values observed together in one capture (finding 3)
    const fl = recs.map(comparedIdentity); const all = [...new Set(fl.flatMap((f) => Object.keys(f)))];
    const varying = all.filter((k) => new Set(fl.map((f) => f[k] ?? 'undefined')).size > 1);
    const bad = varying.filter((k) => !EXEMPTABLE_KEYS.has(k));
    if (bad.length) { notJudged(id, v, 'required-identity-differs', `required identity key(s) ${bad.join(', ')} differ between the control captures: cannot be frozen`, recs); continue; }
    if (varying.length) {
      const dup = varying.find((k) => fl.some((f) => { const val = f[k] === undefined ? undefined : JSON.parse(f[k]); return Array.isArray(val) && new Set(val.map((x) => stableJson(x))).size !== val.length; }));
      if (dup) { notJudged(id, v, 'duplicate-members', `${dup} has duplicate members in a control capture`, recs); continue; }
      identity[id] = { keys: varying.sort(), tuples: [...new Set(fl.map((f) => stableJson(varying.map((k) => f[k] ?? null))))].sort().map((t) => JSON.parse(t)) };
    }
  }
  // the 5 % limit, on the authoritative outcome: the tool never silently judges less than 95 % of a list
  const nNot = Object.keys(inconsistent).length; if (screenVoid(nNot, R.run.list.total)) problems.push(`${nNot} id(s) the control does not agree with itself on (× 20 > ${R.run.list.total}, the list's total): more than 5 % of the list would not be judged`);
  if (prev) problems.push(...shrinkProblems({ exclusions, identity, invalid, inconsistent }, prev, blanks));
  const maskedArea = Object.values(exclusions).reduce((s, e) => s + e.area, 0);
  return { ok: problems.length === 0, problems, exclusions, identity, invalid, inconsistent, counts: { excluded: Object.keys(exclusions).length, maskedArea, identityExempted: Object.keys(identity).length, invalidFrozen: Object.keys(invalid).length, blanks: Object.keys(blanks.ids).length, loadSensitive, screenToolFailures, confirmedInvalid, notJudged: Object.keys(inconsistent).length } };
}
/** "The lists may only shrink", in image coordinates, values, reasons and blanks (finding 16). */
function shrinkProblems(nw, prev, blanks) {
  const p = [];
  // an id the previous lists did not judge may gain an entry: judging it at all is narrower than not judging it
  const wasNotJudged = (id) => !!prev.inconsistent?.entries?.[id];
  for (const id of Object.keys(nw.inconsistent ?? {})) if (!wasNotJudged(id)) p.push(`shrink check: inconsistent ${id} is new (it would not be judged)`);
  for (const [id, e] of Object.entries(nw.exclusions)) {
    const o = prev.exclusions.entries[id]; if (!o) { if (!wasNotJudged(id)) p.push(`shrink check: exclusion ${id} is new`); continue; }
    if (o.width !== e.width || o.height !== e.height) { p.push(`shrink check: exclusion ${id} changes image size ${o.width}x${o.height} → ${e.width}x${e.height}`); continue; }
    const om = runsToMask(o.runs, o.width, o.height), nm = runsToMask(e.runs, e.width, e.height);
    for (let i = 0; i < nm.length; i++) if (nm[i] && !om[i]) { p.push(`shrink check: exclusion ${id} covers pixel (${i % e.width}, ${(i / e.width) | 0}) the previous one did not`); break; }
  }
  for (const [id, e] of Object.entries(nw.identity)) {
    const o = prev.exclusions.identity?.[id]; if (!o) { if (!wasNotJudged(id)) p.push(`shrink check: identity exemption ${id} is new`); continue; }
    if (stableJson(o.keys) !== stableJson(e.keys)) { p.push(`shrink check: identity exemption ${id} changes its keys`); continue; }
    for (const t of e.tuples) if (!o.tuples.some((x) => stableJson(x) === stableJson(t))) { p.push(`shrink check: identity exemption ${id} adds ${JSON.stringify(t).slice(0, 80)}`); break; }
  }
  for (const [id, e] of Object.entries(nw.invalid)) {
    const o = prev.invalid.entries[id]; if (!o) { if (!wasNotJudged(id)) p.push(`shrink check: frozen invalid ${id} is new`); continue; }
    for (const k of ['class', 'signature', 'identity', 'image']) if (stableJson(o[k]) !== stableJson(e[k])) { p.push(`shrink check: frozen invalid ${id} changes its ${k}`); break; }
  }
  for (const [id, e] of Object.entries(blanks.ids)) { const o = prev.blanks.ids[id]; if (!o || stableJson(o.color) !== stableJson(e.color)) p.push(`shrink check: reviewed blank ${id} is new or changed`); }
  return p;
}
const LIST_FILES = ['exclusions.json', 'invalid-control.json', 'blank-control.json', 'inconsistent-control.json'];
function listsBinding(R, blanks) { return { controlRunDigest: R.digest, controlRoot: R.root, listSha256: R.list.sha, inventory: R.selected.length, blankControlDigest: blanks.digest, attempts: Object.fromEntries([1, 2].map((p) => [p, R.attempts[p].map((a) => a.digest)])) }; }
function writeLists(out, res, R, blanks, approval) {
  const binding = listsBinding(R, blanks);
  const files = {
    'exclusions.json': { schema: SCHEMA, kind: 'exclusions', binding, counts: { excluded: res.counts.excluded, maskedArea: res.counts.maskedArea, identityExempted: res.counts.identityExempted }, entries: res.exclusions, identity: res.identity },
    'invalid-control.json': { schema: SCHEMA, kind: 'invalid-control', binding, count: res.counts.invalidFrozen, entries: res.invalid },
    'blank-control.json': blankContent(blanks),
    'inconsistent-control.json': { schema: SCHEMA, kind: 'inconsistent-control', binding, count: res.counts.notJudged, entries: res.inconsistent },
  };
  const digests = {}; for (const [n, v] of Object.entries(files)) { writeJson(path.join(out, n), v); digests[n] = sha256(fs.readFileSync(path.join(out, n))); }
  writeJson(path.join(out, 'lists.json'), { schema: SCHEMA, kind: 'lists', created: new Date().toISOString(), binding, approval, files: digests, counts: res.counts });
  writeFileAtomic(path.join(out, 'review.html'), reviewHtml(res, R, out));
}
function loadListsFile(dir) {
  if (!fs.existsSync(path.join(dir, 'lists.json'))) throw new EvidenceError(`${dir}: no lists.json (not the output of a successful freeze)`);
  const root = fs.realpathSync(dir); const l = readJson(path.join(root, 'lists.json'));
  if (l.schema !== SCHEMA || l.kind !== 'lists') throw new EvidenceError(`${dir}: not a lists dir`);
  // exactly the four named files, each with its digest (finding 16)
  if (stableJson(Object.keys(l.files ?? {}).sort()) !== stableJson([...LIST_FILES].sort())) throw new EvidenceError(`${dir}: lists.json must name exactly ${LIST_FILES.join(', ')}`);
  for (const n of LIST_FILES) if (sha256(fs.readFileSync(path.join(root, n))) !== l.files[n]) throw new EvidenceError(`${dir}/${n} does not match lists.json (the files are frozen together)`);
  const exclusions = readJson(path.join(root, 'exclusions.json')), invalid = readJson(path.join(root, 'invalid-control.json')), inconsistent = readJson(path.join(root, 'inconsistent-control.json'));
  const blanks = loadBlanks(path.join(root, 'blank-control.json'));
  if (inconsistent.schema !== SCHEMA || inconsistent.kind !== 'inconsistent-control' || typeof inconsistent.entries !== 'object' || !inconsistent.entries) throw new EvidenceError(`${dir}: inconsistent-control.json is not an inconsistent-control list`);
  for (const f of [exclusions, invalid, inconsistent]) if (stableJson(f.binding) !== stableJson(l.binding)) throw new EvidenceError(`${dir}: file bindings disagree`);
  if (blanks.digest !== l.binding.blankControlDigest) throw new EvidenceError(`${dir}: blank-control.json is not the reviewed list the freeze bound`);
  for (const e of Object.values(invalid.entries)) if (!freezable(e.class)) throw new EvidenceError(`${dir}: frozen class ${e.class} is not freezable`);
  for (const [id, e] of Object.entries(exclusions.identity ?? {})) for (const k of e.keys ?? ['?']) if (!EXEMPTABLE_KEYS.has(k)) throw new EvidenceError(`${dir}: identity key ${k} of ${id} can never be exempted`);
  return { root, lists: l, exclusions, invalid, inconsistent, blanks, digest: sha256(fs.readFileSync(path.join(root, 'lists.json'))) };
}
/** Lists bound to exactly this control run, its attempts unchanged, and equal to what a freeze of it gives NOW
 * (finding 4, 16): any edit of the lists, of the control's attempts, images or flags is a refusal. */
export function loadLists(dir, C) {
  const L = loadListsFile(dir);
  if (L.lists.binding.controlRunDigest !== C.digest) throw new EvidenceError(`${dir}: these lists were frozen from another control run`);
  if (stableJson(L.lists.binding) !== stableJson(listsBinding(C, L.blanks))) throw new EvidenceError(`${dir}: the control's attempts are not the ones the lists were frozen from`);
  const again = freezeLists(C, L.blanks, null);
  if (!again.ok) throw new EvidenceError(`${dir}: the control no longer freezes: ${again.problems.slice(0, 3).join('; ')}`);
  for (const [k, a, b] of [['exclusions', again.exclusions, L.exclusions.entries], ['identity exemptions', again.identity, L.exclusions.identity], ['frozen invalid', stripPaths(again.invalid), stripPaths(L.invalid.entries)], ['inconsistent (not judged)', again.inconsistent, L.inconsistent.entries]]) if (stableJson(a) !== stableJson(b)) throw new EvidenceError(`${dir}: the ${k} are not what the control gives (edited lists or changed control)`);
  return L;
}
const notJudgedIds = (L) => new Set(Object.keys(L.inconsistent?.entries ?? {}));
const stripPaths = (inv) => Object.fromEntries(Object.entries(inv ?? {}).map(([id, e]) => [id, { ...e, png: undefined, lastChange: undefined }]));

// ───────────────────────────── compare (the gate) ─────────────────────────────
async function compareCmd() {
  need('--control', '--lists', '--out'); if (!args['--candidate']?.length) throw new UsageError('compare needs --candidate (one run, or the parts of one candidate)');
  const C = loadRun(args['--control']); const L = loadLists(args['--lists'], C);
  if (args['--expect-lists'] && L.digest !== args['--expect-lists']) throw new EvidenceError(`--lists ${L.digest} is not the approved --expect-lists ${args['--expect-lists']}`);
  const Ks = args['--candidate'].map((d) => loadRun(d));
  const policy = args['--policy'] ? loadPolicy(args['--policy']) : null;
  const out = freshOut(args['--out'], [args['--control'], args['--lists'], ...args['--candidate'], ...(args['--policy'] ? [args['--policy']] : [])]);
  const diagnostic = !!args['--diagnostic'];
  const report = compareRuns(C, L, Ks, { diagnostic, out, policy });
  writeJson(path.join(out, 'report.json'), report);
  writeFileAtomic(path.join(out, 'report.html'), reportHtml(report));
  const verdict = diagnostic ? `DIAGNOSTIC (not a gate): ${report.ok ? 'no difference' : 'differences'}` : report.ok ? 'PASS' : 'FAIL';
  console.log(`\ncompare: ${report.total} captures; ${Object.entries(report.counts).map(([k, v]) => `${k} ${v}`).join(', ')}; load-sensitive candidate ${report.loadSensitive.candidate} / control ${report.loadSensitive.control}; masked area ${report.maskedArea.total} px; ${verdict}`);
  console.log(`  screen tool failures passed on clean one-worker attempts: candidate ${report.screenToolFailures.candidate}, control ${report.screenToolFailures.control}`);
  console.log(`  not judged (the control does not agree with itself, inconsistent-control.json): ${report.notJudged}`);
  console.log(`  policy: ${report.policy === 'none: exact' ? 'none: exact' : `${report.policy.path} (sha256 ${report.policy.sha256.slice(0, 12)}…, reviewed by ${report.policy.content.reviewed.by} at ${report.policy.content.reviewed.at}): unstable on the control ${report.policy.content.unstableOnControl}, control drift ${report.policy.content.controlDrift}, limit ${report.policy.content.notJudgedLimitPercent} %`}; rows not judged: ${report.notJudgedByReason.inconsistent} inconsistent, ${report.notJudgedByReason.unstable} unstable, ${report.notJudgedByReason.drift} drift; unstable on the control: ${report.unstableOnControl.ids} ids, ${report.unstableOnControl.passedInsideFrozen} passed inside what was frozen, ${report.unstableOnControl.notJudged} not judged`);
  console.log(`  frozen invalid, not compared by pixels: ${report.frozenInvalidNotCompared}; confirmations: ${report.confirmation.map((c) => `${c.byScreen} by the one-worker screen, ${c.byOneAttempt} by one one-worker attempt, ${c.escalated} escalated`).join(' | ') || 'none'}`);
  for (const r of report.rows.filter((x) => !PASSING.has(x.status)).slice(0, 30)) console.log(`  ${pad(r.status, 28)} ${pad(r.id, 60)} ${r.pixels || ''} ${r.notes[0] ?? ''}`);
  for (const p of report.runProblems) console.log(`  PROBLEM: ${p}`);
  console.log(`  report: ${path.join(out, 'report.html')}`);
  return diagnostic ? (report.ok ? 3 : 1) : report.ok ? 0 : 1;
}
const PASSING = new Set(['same-bytes', 'same-pixels', 'excluded-only', 'invalid-frozen', 'load-sensitive', 'retried-after-tool-failure', 'not-judged', 'not-judged-unstable', 'not-judged-drift']);
/** One record pair under the frozen lists: status, pixels outside and inside the mask, notes, panel. */
function judge(Croot, c, Kroot, k, L, out) {
  const row = { status: '', pixels: 0, excludedPixels: 0, notes: [] };
  const nj = L.inconsistent?.entries?.[c.id];
  if (nj) { row.status = 'not-judged'; row.notes.push(`not judged: the control does not agree with itself (${nj.kind}): ${nj.problem}`); return row; }
  const fz = L.invalid.entries[c.id];
  if (fz) {
    const cc = c.valid ? 'valid' : reasonClass(c.problems), kc = k.valid ? 'valid' : reasonClass(k.problems);
    if (cc !== fz.class || stableJson(signatureOf(c.problems)) !== stableJson(fz.signature)) { row.status = 'frozen-invalid-control-changed'; row.notes.push(`control now ${cc}`); return row; }
    if (k.valid) { row.status = 'frozen-invalid-now-valid'; row.notes.push('the candidate renders it: refreeze from a new control'); return row; }
    if (kc !== fz.class) { row.status = 'frozen-invalid-class-changed'; row.notes.push(`candidate ${kc}`); return row; }
    if (stableJson(signatureOf(k.problems)) !== stableJson(fz.signature)) { row.status = 'frozen-invalid-signature-changed'; row.notes.push(`candidate: ${k.problems.map((p) => p.text).join(' | ')}`); return row; }
    if (stableJson(comparedIdentity(k)) !== stableJson(fz.identity)) { row.status = 'frozen-invalid-identity-changed'; row.notes.push(`identity: ${diffKeys(fz.identity, comparedIdentity(k)).slice(0, 3).join(', ')}`); return row; }
    // the image when the class has one: equal, or for never-settles equal outside the pixels that moved on the control
    if (!fz.image) { if (k.file) { row.status = 'frozen-invalid-image-changed'; row.notes.push('an image where the control had none'); return row; } }
    else {
      if (!k.file) { row.status = 'frozen-invalid-image-changed'; row.notes.push('no image where the control had one'); return row; }
      const kb = pngOfRec(Kroot, k);
      if (sha256(kb) !== fz.image.sha256) {
        const cb = pngOfRec(Croot, c); if (sha256(cb) !== fz.image.sha256) { row.status = 'frozen-invalid-control-changed'; return row; }
        const ia = decodePng(cb), ib = decodePng(kb); const d = diffMask(ia, ib);
        const moving = fz.image.movingArea ? runsToMask(fz.image.movingRuns, fz.image.width, fz.image.height) : null;
        let outside = 0; if (d) for (let p = 0; p < d.mask.length; p++) if (d.mask[p] && !(moving && moving[p])) outside++;
        if (!d || outside) { row.status = 'frozen-invalid-image-changed'; row.pixels = d ? outside : ia.width * ia.height; if (out) { const f = `diff/${fileSafe(c.id)}-${k.pass}-${k.attempt}.png`; writeFileAtomic(path.join(out, f), encodePng(threePanel(ia, ib, d?.mask ?? null, moving))); row.diff = f; } return row; }
      }
    }
    row.status = 'invalid-frozen'; return row;
  }
  if (!c.valid || !k.valid) { row.status = !c.valid ? 'invalid-control' : 'invalid-candidate'; row.notes = [...(c.valid ? [] : c.problems.map((p) => `control: ${p.text}`)), ...(k.valid ? [] : k.problems.map((p) => `candidate: ${p.text}`))]; row.toolFailure = [c, k].some((r) => !r.valid && reasonClass(r.problems).split('+').includes('tool')); return row; }
  for (const [r, who] of [[c, 'control'], [k, 'candidate']]) if (r.uniform && !blankApproved(L.blanks, r)) { row.status = 'uniform-unapproved'; row.notes.push(`${who} image is a single colour rgba(${r.uniform.color.join(',')}) and not in the reviewed blank list`); return row; }
  const ka = comparedIdentity(c), kb = comparedIdentity(k); const ex = L.exclusions.identity?.[c.id];
  const differing = [...new Set([...Object.keys(ka), ...Object.keys(kb)])].filter((key) => ka[key] !== kb[key]);
  if (differing.length) {
    // exempted only if every differing key is exempted for this capture and the candidate's values of the exempted keys
    // form one whole tuple observed on the control (finding 3)
    const exempted = ex && differing.every((key) => ex.keys.includes(key)) && ex.tuples.some((t) => stableJson(t) === stableJson(ex.keys.map((key) => kb[key] ?? null)));
    if (exempted) row.notes.push(`exempted ${differing.join(', ')}: values observed together on the control`);
    else { row.identity = true; for (const key of differing.slice(0, 4)) row.notes.push(`identity differs: ${key}: ${String(ka[key] ?? '∅').slice(0, 80)} → ${String(kb[key] ?? '∅').slice(0, 80)}`); }
  }
  const ba = pngOfRec(Croot, c), bb = pngOfRec(Kroot, k);
  if (ba.equals(bb)) { row.status = row.identity ? 'identity-mismatch' : 'same-bytes'; return row; }
  const ia = decodePng(ba), ib = decodePng(bb); const d = diffMask(ia, ib);
  if (!d) { row.status = 'size-differs'; row.notes.push(`control ${ia.width}x${ia.height}, candidate ${ib.width}x${ib.height}`); row.pixels = Math.max(ia.width * ia.height, ib.width * ib.height); if (out) { const f = `diff/${fileSafe(c.id)}-${k.pass}-${k.attempt}.png`; writeFileAtomic(path.join(out, f), encodePng(threePanel(ia, ib, null))); row.diff = f; } return row; }
  const e = L.exclusions.entries[c.id]; const em = e && e.width === ia.width && e.height === ia.height ? runsToMask(e.runs, e.width, e.height) : null;
  for (let p = 0; p < d.mask.length; p++) if (d.mask[p]) { if (em && em[p]) row.excludedPixels++; else row.pixels++; }
  if (d.count && out) { const f = `diff/${fileSafe(c.id)}-${k.pass}-${k.attempt}.png`; writeFileAtomic(path.join(out, f), encodePng(threePanel(ia, ib, d.mask, em))); row.diff = f; }
  row.status = row.identity ? 'identity-mismatch' : row.pixels ? 'differs' : row.excludedPixels ? 'excluded-only' : 'same-pixels';
  return row;
}
export function compareRuns(C, L, Ks, { diagnostic = false, out = null, policy = null } = {}) {
  // the judging policy (none: exact). A row on an id whose control is unstable, or whose control drifted, is not judged
  // when the policy says so: it keeps everything it had and says what it would have been
  const pc = policy?.content ?? null;
  const unstableNJ = (cv) => pc?.unstableOnControl === 'not-judged' && cv.kind === 'unstable';
  const driftNJ = (cv) => unstableNJ(cv) || pc?.controlDrift === 'not-judged';
  const applyPolicy = (row, cv) => {
    if (!pc || PASSING.has(row.status)) return row;
    if (unstableNJ(cv)) return { ...row, status: 'not-judged-unstable', wouldBe: row.status, notes: [...(row.notes ?? []), `not judged (policy: the control of this id is unstable): would be ${row.status}`] };
    if (row.status === 'control-drifted' && pc.controlDrift === 'not-judged') return { ...row, status: 'not-judged-drift', wouldBe: row.status, notes: [...(row.notes ?? []), 'not judged (policy: the control drifted; the evidence is the control build alone, frozen against re-measured)'] };
    return row;
  };
  const runProblems = [];
  if (C.run.role !== 'control') runProblems.push(`--control is a ${C.run.role} run`);
  if (!Ks.length) runProblems.push('no candidate run');
  // one candidate = one build with one recipe across all its parts (finding 1)
  for (const K of Ks.slice(1)) { try { samePartRecipe(Ks[0], K); } catch (e) { runProblems.push(`${K.root}: ${e.message}`); } }
  for (const K of Ks) {
    if (K.run.role !== 'candidate' && !diagnostic) runProblems.push(`${K.root}: role ${K.run.role}; a gate compares a candidate run (self-comparison is --diagnostic only)`);
    if (K.digest === C.digest) runProblems.push('the candidate is the control run itself');
    try { sameRecipe(C, K); } catch (e) { runProblems.push(e.message); }
    if (!diagnostic && K.run.profile.name !== 'gate') runProblems.push(`${K.root}: profile ${K.run.profile.name}; a gate needs the gate profile`);
    // the control's own build is decided by its receipt, not by bytes: two separate builds may be byte-identical (finding 13)
    const kr = K.run.build.receipt, cr = C.run.build.receipt;
    if (!diagnostic && (!kr || !cr)) runProblems.push(`${K.root}: a gate needs build receipts on both sides`);
    if (kr && cr && (kr.receiptId === cr.receiptId || kr.output.root === cr.output.root) && !diagnostic) runProblems.push(`${K.root}: the candidate is the control's own build (same receipt or the same build directory): --diagnostic only`);
    if (!diagnostic && !(K.run.inventory?.ok && C.run.inventory?.ok)) runProblems.push(`${K.root}: a gate needs a complete, checked inventory on both sides`);
  }
  if (C.run.profile.name !== 'gate' && !diagnostic) runProblems.push('the control was not captured with the gate profile');
  const ctl = controlVerdicts(C);
  const seen = new Map(); for (const K of Ks) for (const id of K.selected) { if (seen.has(id)) runProblems.push(`${id} is in two candidate runs`); seen.set(id, K); }
  const inv = inventoryDelta(C.selected, [...seen.keys()]);
  const rows = []; const masked = {};
  for (const id of inv.missing) rows.push({ id, status: 'missing-in-candidate', pixels: 0, excludedPixels: 0, notes: [] });
  for (const id of inv.extra) rows.push({ id, status: 'missing-in-control', pixels: 0, excludedPixels: 0, notes: [] });
  let loadSensitiveCandidate = 0, screenToolFailures = 0; const effective = []; const confirmation = [];
  for (const K of Ks) {
    // a candidate whose screen record is refused still gets its rows, judged from its screen capture, so a reader sees
    // what differs; the refusal makes the verdict FAIL (point D)
    const screenOnly = (why) => { for (const id of K.selected) { const cv = ctl.get(id); if (!cv) continue; const row = { id, ...judge(C.root, cv.final, K.root, K.attempts[1][0].byId.get(id), L, out), unconfirmed: true }; row.notes = [...row.notes, why]; row.story = cv.final.story; row.setup = cv.final.setup; rows.push(row); } };
    let screen; try { screen = loadScreen(K, () => candidateFlags(C, K, notJudgedIds(L))); } catch (e) { runProblems.push(e.message); screenOnly('screen record refused: this row is the screen capture only'); continue; }
    if (screen.controlRunDigest !== C.digest || screen.listsDigest !== L.digest) { runProblems.push(`${K.root}: its screen was made against another control or other lists`); screenOnly('screen made against another control or other lists: this row is the screen capture only'); continue; }
    const flagged = new Map(screen.flagged.map((f) => [f.id, f])); const want = [...flagged.keys()];
    // the plan is derived from the evidence (point C): confirmations on the candidate side only, the rest in full on both
    const plan = candidatePlan(K, screen.flagged);
    try { checkPlanCoverage(K, plan, [1]); } catch (e) { runProblems.push(e.message); }
    const restSet = new Set(plan.rest ?? want), confirmedSet = new Set([...plan.byScreen, ...(plan.confirmed ?? [])]);
    confirmation.push({ run: K.root, byScreen: plan.byScreen.length, byOneAttempt: plan.confirmed?.length ?? 0, escalated: plan.escalated?.length ?? 0, full: plan.full.length });
    let rem = null;
    if (restSet.size) {
      try { rem = loadRun(path.join(K.root, 'control-remeasure')); } catch (e) { runProblems.push(`${K.root}: control re-measurement: ${e.message}`); }
      if (rem) {
        if (rem.run.remeasureOf !== C.digest) runProblems.push(`${K.root}: the control re-measurement is bound to another control`);
        if (rem.run.forCandidate?.runDigest !== K.digest || rem.run.forCandidate?.screenSha256 !== screen.sha256) runProblems.push(`${K.root}: the control re-measurement was made for another candidate run or screen (transplanted)`);
        if (stableJson([...rem.selected].sort()) !== stableJson([...restSet].sort())) runProblems.push(`${K.root}: the control re-measurement covers other ids than the plan's (the full ids and the escalated confirmations)`);
        if (rem.run.build.treeDigest !== C.run.build.treeDigest || (rem.run.build.receiptDigest ?? null) !== (C.run.build.receiptDigest ?? null)) runProblems.push(`${K.root}: the control re-measurement served another build`);
        try { samePartRecipe(C, rem); } catch (e) { runProblems.push(`${K.root}: the control re-measurement used another recipe: ${e.message}`); }
      }
    }
    effective.push({ run: K.root, hooks: K.run.probe.hooks, controlHooks: C.run.probe.hooks, inputs: K.run.probe.inputs, controlInputs: C.run.probe.inputs, approvedOrigins: K.run.approvedOrigins, flagged: flagged.size,
      classified: K.attempts[1].flatMap((a) => (a ? a.records.flatMap((r) => r.requestsClassified ?? []) : [])), controlClassified: rem ? rem.attempts[1].flatMap((a) => (a ? a.records.flatMap((r) => r.requestsClassified ?? []) : [])) : [],
      ignored: K.attempts[1].flatMap((a) => (a ? a.records.flatMap((r) => r.requestsIgnored ?? []) : [])) });
    const oneWorkerScreen = K.attempts[1][0].workers === 1;
    for (const id of K.selected) {
      const cv = ctl.get(id); if (!cv) continue;
      const k0 = K.attempts[1][0].byId.get(id);
      let row;
      if (!flagged.has(id)) row = { id, ...judge(C.root, cv.final, K.root, k0, L, out) };
      else if (confirmedSet.has(id)) {
        // invalid exactly like the frozen entry, confirmed by one one-worker look; judged against the frozen entry as always
        const byScreen = plan.byScreen.includes(id); const kk = byScreen ? k0 : K.attempts[1][1].byId.get(id);
        if (!L.invalid.entries[id]) runProblems.push(`${id}: confirmed invalid, but not frozen invalid on the control`);
        row = { id, ...judge(C.root, cv.final, K.root, kk, L, out), screen: judge(C.root, cv.final, K.root, k0, L, null), confirmedBy: byScreen ? 'one-worker screen' : 'one one-worker attempt' };
        row.notes = [...row.notes, `confirmed by ${row.confirmedBy}: invalid exactly like the control's frozen entry`];
      } else if (!K.attempts[1][1] && plan.first.length) row = { id, status: 'not-remeasured', pixels: 0, excludedPixels: 0, notes: ['flagged, not re-measured'] };
      else {
        const screenRow = judge(C.root, cv.final, K.root, k0, L, out); const attempts = []; let drift = null;
        for (let a = 1; a <= ATTEMPTS; a++) {
          const kk = K.attempts[1][a]?.byId.get(id), cc = rem?.attempts[1][a]?.byId.get(id);
          if (!kk || !cc) { attempts.push({ attempt: a, status: 'not-remeasured' }); continue; }
          // the re-measured control must still be the frozen control (outside the frozen exceptions) before its agreement
          // with the candidate means anything (finding 2)
          const cont = judge(C.root, cv.final, rem.root, cc, L, null);
          if (!PASSING.has(cont.status) || cont.status === 'load-sensitive') drift = drift ?? { attempt: a, status: cont.status, notes: cont.notes };
          attempts.push({ attempt: a, controlContinuity: cont.status, ...judge(C.root, cv.final, K.root, kk, L, out) });
        }
        // every attempt that was required and made is evidence: a missing or failing one fails the row, whatever the screen
        // gave (review narrow-a, 4 and 17); a tool failure in a one-worker attempt is never a pass
        const failing = attempts.find((x) => !PASSING.has(x.status));
        const screenTool = !k0.valid && reasonClass(k0.problems).split('+').includes('tool');
        if (drift) { row = { id, status: 'control-drifted', pixels: 0, excludedPixels: 0, notes: [`the re-measured control differs from the frozen control in attempt ${drift.attempt} (${drift.status}): capture a new control`], screen: screenRow, attempts }; if (!driftNJ(cv)) runProblems.push(`${id}: the control drifted since its freeze: capture a new control`); }
        else if (failing) row = { id, ...failing, notes: [...(failing.notes ?? []), `screen: ${screenRow.status}; attempt ${failing.attempt} of ${ATTEMPTS}`], screen: screenRow, attempts };
        // a tool failure on the screen is no measurement of the page: the three clean one-worker attempts on both sides are
        // (review 2c.2 as settled in narrow-a); it stays recorded on the row and counted in the report, never as load-sensitive
        else if (screenTool) { row = { id, status: 'retried-after-tool-failure', pixels: 0, excludedPixels: Math.max(0, ...attempts.map((x) => x.excludedPixels ?? 0)), notes: [`screen tool failure: ${k0.problems.map((p) => p.text).join(' | ').slice(0, 200)}; ${ATTEMPTS} clean one-worker attempts on both sides pass, the control unchanged`], screen: screenRow, attempts }; screenToolFailures++; }
        else if (oneWorkerScreen) row = { id, ...screenRow, notes: [...screenRow.notes, 'the screen ran with one worker: it is authoritative'], screen: screenRow, attempts };
        else {
          const ls = !PASSING.has(screenRow.status);
          row = { id, status: ls ? 'load-sensitive' : screenRow.status, pixels: 0, excludedPixels: Math.max(screenRow.excludedPixels ?? 0, ...attempts.map((x) => x.excludedPixels ?? 0)), diff: screenRow.diff, notes: [`screen: ${screenRow.status} (${screenRow.pixels} px); ${ATTEMPTS} one-worker attempts on both sides pass, the control unchanged`], screen: screenRow, attempts };
          if (ls) loadSensitiveCandidate++;
        }
      }
      row = applyPolicy(row, cv);
      row.story = cv.final.story; row.setup = cv.final.setup;
      if (L.exclusions.entries[id]) masked[id] = L.exclusions.entries[id].area;
      rows.push(row);
    }
  }
  const counts = {}; for (const r of rows) counts[r.status] = (counts[r.status] ?? 0) + 1;
  // the rows not judged, by reason, and the limit of the policy: a drift that touches many captures still fails
  const notJudgedByReason = { inconsistent: counts['not-judged'] ?? 0, unstable: counts['not-judged-unstable'] ?? 0, drift: counts['not-judged-drift'] ?? 0 };
  const notJudgedAll = notJudgedByReason.inconsistent + notJudgedByReason.unstable + notJudgedByReason.drift;
  if (pc && notJudgedAll * 100 > pc.notJudgedLimitPercent * rows.length) runProblems.push(`${notJudgedAll} of ${rows.length} rows are not judged (${notJudgedByReason.inconsistent} inconsistent, ${notJudgedByReason.unstable} unstable, ${notJudgedByReason.drift} drift): more than the policy's ${pc.notJudgedLimitPercent} %: capture a new control`);
  const unstableRows = rows.filter((r) => ctl.get(r.id)?.kind === 'unstable');
  const unstableOnControl = { ids: unstableRows.length, passedInsideFrozen: unstableRows.filter((r) => PASSING.has(r.status) && !NOT_JUDGED.has(r.status)).length, notJudged: unstableRows.filter((r) => r.status === 'not-judged-unstable').length, inconsistent: unstableRows.filter((r) => r.status === 'not-judged').length, failing: unstableRows.filter((r) => !PASSING.has(r.status)).length };
  const failing = rows.filter((r) => !PASSING.has(r.status));
  const loadSensitiveControl = [...ctl.values()].filter((v) => v.kind === 'load-sensitive').length;
  const okAll = failing.length === 0 && runProblems.length === 0;
  return { schema: SCHEMA, kind: 'compare', created: new Date().toISOString(), diagnostic, gate: !diagnostic, verdict: diagnostic ? 'DIAGNOSTIC' : okAll ? 'PASS' : 'FAIL',
    control: { root: C.root, digest: C.digest, build: C.run.build.treeDigest, receipt: C.run.build.receipt?.receiptId ?? null, hooks: C.run.probe.hooks }, candidates: Ks.map((K) => ({ root: K.root, digest: K.digest, build: K.run.build.treeDigest, receipt: K.run.build.receipt?.receiptId ?? null, part: K.run.part?.name ?? null })),
    lists: { root: L.root, digest: L.digest, exclusions: Object.keys(L.exclusions.entries).length, identityExemptions: L.exclusions.identity ?? {}, invalidFrozen: Object.keys(L.invalid.entries).length, blanks: Object.keys(L.blanks.ids).length, notJudged: Object.keys(L.inconsistent?.entries ?? {}).length },
    approvedMasks: C.list.gate.approvedMasks ?? {},
    ok: okAll, runProblems, total: rows.length, counts,
    policy: policy ? { path: policy.path, sha256: policy.sha256, content: policy.content } : 'none: exact', notJudgedByReason, unstableOnControl,
    loadSensitive: { candidate: loadSensitiveCandidate, control: loadSensitiveControl },
    // captures not compared by pixels because they are frozen invalid (matched on class, signature, identity, image)
    frozenInvalidNotCompared: rows.filter((r) => r.status === 'invalid-frozen').length, confirmation,
    // captures of ids the control does not agree with itself on (inconsistent-control.json): captured, never judged
    notJudged: rows.filter((r) => r.status === 'not-judged').length,
    // candidate screen captures that failed for a tool reason and passed only on their clean one-worker attempts
    screenToolFailures: { candidate: screenToolFailures, control: [...ctl.values()].filter((v) => v.screenToolFailure).length },
    maskedArea: { total: Object.values(masked).reduce((s, x) => s + x, 0), perCapture: masked },
    changedPixelsOutsideExclusions: rows.reduce((s, r) => s + (r.pixels ?? 0), 0), effective,
    rows: rows.sort((p, q) => Number(PASSING.has(p.status)) - Number(PASSING.has(q.status)) || (q.pixels ?? 0) - (p.pixels ?? 0) || (p.id < q.id ? -1 : 1)) };
}

// ───────────────────────────── review pages ─────────────────────────────
const CSS_PAGE = ':root{color-scheme:light dark;--bg:#fff;--fg:#111;--mut:#666;--bad:#c00;--line:#ddd}@media (prefers-color-scheme:dark){:root{--bg:#111;--fg:#eee;--mut:#aaa;--bad:#f66;--line:#333}}body{background:var(--bg);color:var(--fg);font:14px/1.45 system-ui,sans-serif;margin:0;padding:16px}h1{font-size:20px}h2{font-size:15px;margin:12px 0 6px;word-break:break-all}small{color:var(--mut)}.row{border-top:1px solid var(--line);padding:10px 0}.row img{max-width:100%;border:1px solid var(--line)}table{border-collapse:collapse;width:100%}td,th{padding:3px 8px;border-top:1px solid var(--line);text-align:left;vertical-align:top;word-break:break-word}code{font-size:12px}';
function reviewHtml(res, R, out) {
  const rel = (p) => (p ? path.relative(out, p) : null);
  const ex = Object.entries(res.exclusions).sort((a, b) => b[1].area - a[1].area).map(([id, e]) => `<tr><td><code>${esc(id)}</code></td><td>${e.area.toLocaleString('en')} px of ${(e.width * e.height).toLocaleString('en')} (${((100 * e.area) / (e.width * e.height)).toFixed(2)} %)</td></tr>`).join('');
  const idr = Object.entries(res.identity).map(([id, e]) => `<tr><td><code>${esc(id)}</code></td><td><code>${esc(e.keys.join(', '))}</code>: ${esc(JSON.stringify(e.tuples).slice(0, 600))}</td></tr>`).join('');
  const nj = Object.entries(res.inconsistent ?? {}).map(([id, e]) => `<tr><td><code>${esc(id)}</code></td><td>${esc(e.kind)}</td><td>${esc(e.problem)}</td><td>${esc(e.captures.map((x) => `${x.pass}.${x.attempt} ${x.valid ? 'valid' : x.class} ${(x.sha256 ?? 'no image').slice(0, 12)}`).join(' · '))}</td></tr>`).join('');
  const inv = Object.entries(res.invalid).map(([id, e]) => `<tr><td><code>${esc(id)}</code></td><td>${esc(e.class)}</td><td>${esc(e.reason)}</td><td>${e.png ? `<a href="${esc(rel(e.png))}">png</a>` : ''}${e.lastChange?.panel ? ` · <a href="${esc(rel(e.lastChange.panel))}">last two shots</a>` : ''}</td></tr>`).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Control lists review</title><style>${CSS_PAGE}</style></head><body>
<h1>Control lists (frozen from ${esc(R.root)})</h1><p>${res.counts.excluded} exclusions, masked area ${res.counts.maskedArea.toLocaleString('en')} px · ${res.counts.identityExempted} identity exemptions · ${res.counts.invalidFrozen} frozen invalid · ${res.counts.blanks} reviewed blanks · ${res.counts.loadSensitive} load-sensitive · ${res.counts.screenToolFailures} screen tool failures passed on clean one-worker attempts · ${res.counts.confirmedInvalid} invalid captures confirmed by one one-worker look · ${res.counts.notJudged} not judged (the control does not agree with itself)</p>
<h2>Exclusions (exact masks from the one-worker captures)</h2>${ex ? `<table>${ex}</table>` : '<p>None.</p>'}<h2>Identity exemptions (whole tuples observed on the control)</h2>${idr ? `<table>${idr}</table>` : '<p>None.</p>'}
<h2>Frozen invalid</h2>${inv ? `<table><tr><th>capture</th><th>class</th><th>reason</th><th></th></tr>${inv}</table>` : '<p>None.</p>'}
<h2>Not judged (inconsistent-control.json)</h2>${nj ? `<table><tr><th>capture</th><th>kind</th><th>problem</th><th>authoritative captures</th></tr>${nj}</table>` : '<p>None.</p>'}</body></html>\n`;
}
function reportHtml(r) {
  const shown = r.rows.filter((x) => !PASSING.has(x.status) || NOT_JUDGED.has(x.status) || x.excludedPixels || x.status === 'load-sensitive' || x.notes?.some((n) => n.startsWith('exempted')));
  const rows = shown.map((x) => `<section class="row"><h2>${esc(x.id)} <small>${esc(x.status)}${x.wouldBe ? ` (would be ${esc(x.wouldBe)})` : ''}${x.pixels ? ` · ${x.pixels.toLocaleString('en')} px outside the mask` : ''}${x.excludedPixels ? ` · ${x.excludedPixels.toLocaleString('en')} px inside the mask (excluded, orange)` : ''}</small></h2>${x.notes?.length ? `<ul>${x.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}${x.diff ? `<img loading="lazy" src="${esc(x.diff)}" alt="control | candidate | difference">` : ''}${(x.attempts ?? []).map((a) => (a.diff ? `<p><small>attempt ${a.attempt}: ${esc(a.status)} (control continuity: ${esc(a.controlContinuity ?? '?')})</small><br><img loading="lazy" src="${esc(a.diff)}"></p>` : `<p><small>attempt ${a.attempt}: ${esc(a.status)} (control continuity: ${esc(a.controlContinuity ?? '?')})</small></p>`)).join('')}${x.screen?.diff ? `<p><small>screen: ${esc(x.screen.status)}</small><br><img loading="lazy" src="${esc(x.screen.diff)}"></p>` : ''}</section>`).join('\n');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Pixel sweep report</title><style>${CSS_PAGE}</style></head><body>
<h1>Pixel sweep: ${r.diagnostic ? `DIAGNOSTIC, not a gate (${r.ok ? 'no difference' : 'differences'})` : r.ok ? 'PASS' : 'FAIL'}</h1>
<table><tr><td>control</td><td><code>${esc(r.control.root)}</code> build ${esc(r.control.build.slice(0, 16))} receipt ${esc(r.control.receipt ?? 'none')}</td></tr>${r.candidates.map((k) => `<tr><td>candidate${k.part ? ` (${esc(k.part)})` : ''}</td><td><code>${esc(k.root)}</code> build ${esc(k.build.slice(0, 16))} receipt ${esc(k.receipt ?? 'none')}</td></tr>`).join('')}
<tr><td>lists</td><td><code>${esc(r.lists.root)}</code>: ${r.lists.exclusions} exclusions (masked area ${r.maskedArea.total.toLocaleString('en')} px), ${Object.keys(r.lists.identityExemptions).length} identity exemptions, ${r.lists.invalidFrozen} frozen invalid, ${r.lists.blanks} reviewed blanks; approved masks: ${esc(Object.keys(r.approvedMasks).join(', ') || 'none')}</td></tr>
<tr><td>counts</td><td>${Object.entries(r.counts).map(([k, v]) => `${esc(k)} ${v}`).join(' · ')}</td></tr><tr><td>not judged</td><td>${r.notJudged} (the control does not agree with itself; listed below)</td></tr>
<tr><td>policy</td><td>${r.policy === 'none: exact' ? 'none: exact' : `<code>${esc(r.policy.path)}</code> sha256 ${esc(r.policy.sha256)}: ${esc(JSON.stringify(r.policy.content))}`}</td></tr><tr><td>not judged by reason</td><td>inconsistent ${r.notJudgedByReason.inconsistent} · unstable ${r.notJudgedByReason.unstable} · drift ${r.notJudgedByReason.drift}</td></tr><tr><td>unstable on the control</td><td>${r.unstableOnControl.ids} ids: ${r.unstableOnControl.passedInsideFrozen} passed inside what was frozen, ${r.unstableOnControl.notJudged} not judged</td></tr><tr><td>load-sensitive</td><td>candidate ${r.loadSensitive.candidate}, control ${r.loadSensitive.control}</td></tr>
<tr><td>effective recipe</td><td>${r.effective.map((e) => `candidate hooks ${esc(e.hooks.join(','))}, inputs ${esc(JSON.stringify(e.inputs ?? {}).slice(0, 200))}, origins ${esc((e.approvedOrigins ?? []).join(',') || 'none')} / control hooks ${esc(e.controlHooks.join(','))}; classified requests: candidate ${e.classified.length}, control re-measurement ${e.controlClassified.length}; ignored ${e.ignored.length}`).join('<br>')}</td></tr></table>
${r.runProblems.length ? `<ul>${r.runProblems.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
<p>Every raw difference is shown, failures first; differences inside a frozen mask are marked excluded (orange in the third panel).</p>${rows || '<p>No raw difference.</p>'}</body></html>\n`;
}

// ───────────────────────────── selftest ─────────────────────────────
/** Synthetic runs written in the real format, so every reader check runs against them. */
function writeSyntheticAttempt(dir, digest, L, p, k, recs, { toolSha = TOOL_SHA, build, workers = 8 } = {}) {
  const dirRel = `pass-${p}/attempt-${k}`; const ad = path.join(dir, dirRel); fs.mkdirSync(path.join(ad, 'png'), { recursive: true });
  const records = recs.map((r) => {
    const c = L.byId.get(r.id);
    const rec = { id: r.id, spec: L.specs[r.id] ?? 'x', story: c?.story ?? null, setup: c?.setup ?? null, pass: p, attempt: k, workers: k ? 1 : workers, problems: r.problems ?? [], identity: r.identity ?? { fonts: ['Inter|400|normal'] }, requests: r.requests ?? { failed: [], external: [], fonts: [] }, pageErrors: r.pageErrors ?? [], settle: { tries: 2, settled: !(r.problems?.length) }, uniform: null };
    if (r.img) { const png = encodePng(r.img); const name2 = `${fileSafe(r.id)}.png`; fs.writeFileSync(path.join(ad, 'png', name2), png); rec.file = `${dirRel}/png/${name2}`; rec.sha256 = sha256(png); rec.width = r.img.width; rec.height = r.img.height; rec.uniform = uniformColor(r.img); }
    if (r.panel) { const png = encodePng(threePanel(r.panel, r.img ?? r.panel, null)); const name3 = `${fileSafe(r.id)}.unsettled.png`; fs.writeFileSync(path.join(ad, 'png', name3), png); rec.settle = { tries: 20, settled: false, lastChange: { shots: [19, 20], panel: `${dirRel}/png/${name3}`, panelSha256: sha256(png) } }; }
    Object.assign(rec, r.over ?? {});
    if (!(r.over && 'valid' in r.over)) rec.valid = rec.problems.length === 0;
    return rec;
  });
  writeJson(path.join(ad, 'attempt.json'), { schema: SCHEMA, kind: 'attempt', runDigest: digest, pass: p, attempt: k, workers: k ? 1 : workers, attemptKind: k ? 'remeasure' : 'screen', ids: records.map((r) => r.id), started: `2026-01-0${p}T00:00:0${k}Z`, finished: 'x', wallMs: 1, tool: { sha256: toolSha }, buildBefore: build, buildAfter: build, receiptDigest: build.receiptDigest ?? null, browserRelaunches: 0, records });
}
const syntheticReceipt = (build, id = `rc-${build}`, root = `/synthetic/${build}`) => ({ schema: RECEIPT_SCHEMA, receiptId: id, created: '2026-01-01T00:00:00Z', label: null, archive: { path: `/synthetic/${build}.tgz`, sha256: sha256(build) }, install: null, output: { root, treeDigest: build, files: 1 } });
export function syntheticRun(root, { role = 'control', list, passes, attempts, build = 'build-A', receipt = syntheticReceipt(build), profile = PROFILES.gate, toolSha = TOOL_SHA, probeSha = null, probeOptions = {}, probeInputs = NO_INPUTS, approvedOrigins = [], part = null, name, runOver = {}, workers = 8 }) {
  const dir = path.join(root, name); fs.mkdirSync(dir, { recursive: true });
  const L = loadList(list); const b = { treeDigest: build, files: 1, served: {}, receipt, receiptDigest: receipt ? digestOf(receipt) : null, buildId: null };
  writeJson(path.join(dir, 'run.json'), { schema: SCHEMA, kind: 'run', runId: randomUUID(), role, created: new Date().toISOString(), passes, tool: { sha256: toolSha }, probe: { path: null, sha256: probeSha, hooks: [], options: probeOptions, inputs: probeInputs },
    list: { path: L.file, sha256: L.sha, total: L.captures.length, inventory: L.meta.inventory ?? null }, part, inventory: { ok: true, declared: true }, profile, playwright: { package: 'playwright', version: '1.49.0' }, browser: { version: '131', args: profile.browserArgs }, approvedOrigins, build: b, served: { staticDir: '/synthetic', origin: STATIC_ORIGIN }, ...runOver });
  const digest = sha256(fs.readFileSync(path.join(dir, 'run.json')));
  for (const [key, recs] of Object.entries(attempts)) { const [p, k] = key.split('.').map(Number); writeSyntheticAttempt(dir, digest, L, p, k, recs, { toolSha, build: b, workers }); }
  return dir;
}

async function selftest() {
  const root = args['--out'] ? freshOut(args['--out']) : fs.mkdtempSync(path.join(os.tmpdir(), 'pixel-sweep-selftest-'));
  const quiet = console.log, quietErr = console.error; const results = [];
  const check = (finding, name, ok, detail = '') => results.push({ finding, name, ok: !!ok, detail });
  const mute = (fn) => { console.log = () => {}; try { return fn(); } finally { console.log = quiet; } };
  const muteAsync = async (fn) => { console.log = () => {}; console.error = () => {}; try { return await fn(); } finally { console.log = quiet; console.error = quietErr; } };
  const throwsLike = (fn, re) => { try { mute(fn); return false; } catch (e) { return re.test(e.message); } };
  const rejectsLike = async (fn, re) => { try { await muteAsync(fn); return false; } catch (e) { return re.test(e.message); } };
  const img = (w, h, f) => { const data = Buffer.alloc(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.set(f(x, y), (y * w + x) * 4); return { width: w, height: h, data }; };
  const base = img(32, 16, (x, y) => (x > 4 && x < 14 && y > 2 && y < 10 ? [0, 98, 255, 255] : [255, 255, 255, 255]));
  const white = img(32, 16, () => [255, 255, 255, 255]);
  const errImg = img(32, 16, (x) => (x < 16 ? [200, 0, 0, 255] : [255, 255, 255, 255]));
  const dot = (src, x, y, c = [255, 0, 0, 255]) => { const o = { ...src, data: Buffer.from(src.data) }; o.data.set(c, (y * o.width + x) * 4); return o; };
  const ERR = (t = 'failure indicator: Storybook error display (story threw or failed to load)') => problem('story-error', 'storybook-error-display', t);
  const NS = (px = 5) => problem('never-settles', 'never-settles', `never settles: no two consecutive shots identical in 20 shots 100 ms apart; last two shots differ in ${px} px inside x 25, y 5, 1×1`, 'never settles');
  const nsImg = (v) => dot(base, 25, 5, [v, v, 0, 255]);
  // 6 named captures + 100 fillers, so a few flags stay under the 5 % rule (flagged × 20 > total voids a screen)
  const named = ['a@S1', 'b@S1', 'c@S1', 'broken@S1', 'blank@S1', 'ns@S1']; const fillers = Array.from({ length: 100 }, (_, i) => `f${String(i).padStart(3, '0')}@S1`);
  const ids = [...named, ...fillers];
  const listFile = path.join(root, 'list.json'); fs.writeFileSync(listFile, JSON.stringify({ inventory: { kind: 'declared', complete: true }, captures: ids.map((id) => ({ id, story: id.split('@')[0], setup: 'S1' })) }));
  const L0 = loadList(listFile);
  let nsV = 0;
  const defRec = (id) => (id === 'blank@S1' ? { img: white } : id === 'broken@S1' ? { img: errImg, problems: [ERR()] } : id === 'ns@S1' ? (() => { const v = (nsV++ % 2) ? 10 : 20; return { img: nsImg(v), panel: nsImg(30 - v), problems: [NS(1 + (nsV % 3))] }; })() : { img: base });
  const recsFor = (over = {}, only = null) => (only ?? ids).map((id) => ({ id, ...defRec(id), ...(over[id] ?? {}) }));
  let n = 0; const nm = (s) => `${s}-${String(++n).padStart(3, '0')}`;
  /** A control run: p2 overrides pass 2 (screen and 1-worker attempts); the flagged ids get ATTEMPTS attempts per pass. */
  /** Writes a control's re-measurement as captureCmd does: pass 1 attempt 1 (full + confirmations), then the rest. */
  const synthRemeasureControl = (dir, R, flagged, recs) => {
    let plan = controlPlan(R, flagged); const o = { build: R.run.build, toolSha: R.run.tool.sha256 };
    if (!plan.first.length) return plan;
    writeSyntheticAttempt(dir, R.digest, L0, 1, 1, recs(1, 1, plan.first), o); plan = controlPlan(loadRun(dir), flagged);
    if (plan.rest.length) for (let k = 1; k <= ATTEMPTS; k++) for (const p of [1, 2]) if (!(p === 1 && k === 1)) writeSyntheticAttempt(dir, R.digest, L0, p, k, recs(p, k, plan.rest), o);
    return plan;
  };
  const ctlRun = ({ p1 = {}, p2 = {}, att1 = null, att2 = null, extra = {}, only = null, noRemeasure = false } = {}) => {
    const dir = syntheticRun(root, { name: nm('ctl'), role: 'control', list: listFile, passes: 2, attempts: { '1.0': recsFor(p1, only), '2.0': recsFor(p2, only) }, ...extra });
    const R = loadRun(dir); const flagged = controlFlags(R);
    if (!noRemeasure) synthRemeasureControl(dir, R, flagged, (p, k, ids) => recsFor(p === 1 ? (att1 ? att1(k) : {}) : (att2 ? att2(k) : p2), ids));
    writeScreen(dir, { runDigest: R.digest, side: 'control-pair', total: R.selected.length, flagged });
    return dir;
  };
  const blanksFile = path.join(root, 'blanks.json'); fs.writeFileSync(blanksFile, JSON.stringify({ schema: 'pixel-sweep-blanks/1', reviewed: { by: 'selftest', at: '2026-12-16' }, ids: { 'blank@S1': { color: [255, 255, 255, 255] } } }));
  const noBlanks = path.join(root, 'noblank.json'); fs.writeFileSync(noBlanks, JSON.stringify({ schema: 'pixel-sweep-blanks/1', reviewed: { by: 's', at: 'd' }, ids: {} }));
  const freezeTo = (C, blanks = blanksFile, prev = null) => { const R = loadRun(C); const res = freezeLists(R, loadBlanks(blanks), prev ? loadListsFile(prev) : null); if (!res.ok) return { res }; const out = path.join(root, nm('lists')); fs.mkdirSync(out); writeLists(out, res, R, loadBlanks(blanks), { firstApproval: !prev, previous: null }); return { res, out }; };
  /** A candidate run with its screen and, for flagged ids, ATTEMPTS one-worker attempts on itself and a control re-measurement. */
  const candRun = (C, Ldir, { p = {}, attK = null, attC = null, extra = {}, remeasure = true, remOver = null, remFor = null, only = null } = {}) => {
    const dir = syntheticRun(root, { name: nm('cand'), role: 'candidate', list: listFile, passes: 1, attempts: { '1.0': recsFor(p, only) }, build: 'build-B', ...extra });
    const K = loadRun(dir); const Cr = loadRun(C); const L = loadLists(Ldir, Cr); const flagged = candidateFlags(Cr, K, new Set(Object.keys(L.inconsistent?.entries ?? {})));
    writeScreen(dir, { runDigest: K.digest, side: 'candidate', controlRunDigest: Cr.digest, listsDigest: L.digest, total: K.selected.length, workers: K.attempts[1][0].workers, flagged });
    const screenSha = sha256(fs.readFileSync(path.join(dir, 'screen.json')));
    const fl = flagged.map((f) => f.id);
    let plan = null;
    if (remeasure && candidateRemeasured(fl.length)) {
      const o = { build: K.run.build, toolSha: K.run.tool.sha256 }; plan = candidatePlan(K, flagged);
      if (plan.first.length) { writeSyntheticAttempt(dir, K.digest, L0, 1, 1, recsFor(attK ? attK(1) : p, plan.first), o); plan = candidatePlan(loadRun(dir), flagged); }
      const rest = plan.rest ?? [];
      if (rest.length) {
        for (let k = 2; k <= ATTEMPTS; k++) writeSyntheticAttempt(dir, K.digest, L0, 1, k, recsFor(attK ? attK(k) : p, rest), o);
        const remRoot = path.join(dir, 'control-remeasure'); fs.mkdirSync(remRoot);
        writeJson(path.join(remRoot, 'run.json'), { ...Cr.run, runId: randomUUID(), created: new Date().toISOString(), remeasureOf: Cr.digest, forCandidate: remFor ?? { runDigest: K.digest, screenSha256: screenSha }, flagged: rest, passes: 1, part: { name: 'control-remeasure', filter: null, ids: rest }, ...(remOver ?? {}) });
        const rd = sha256(fs.readFileSync(path.join(remRoot, 'run.json')));
        for (let k = 1; k <= ATTEMPTS; k++) writeSyntheticAttempt(remRoot, rd, L0, 1, k, recsFor(attC ? attC(k) : {}, rest), { build: Cr.run.build, toolSha: Cr.run.tool.sha256 });
      }
    }
    return { dir, flagged: fl, plan };
  };
  const cmp = (C, Ldir, Kdirs, o = {}) => { const out = path.join(root, nm('rep')); fs.mkdirSync(out); const r = mute(() => compareRuns(loadRun(C), loadLists(Ldir, loadRun(C)), Kdirs.map((d) => loadRun(d)), { ...o, out })); r._out = out; return r; };
  const statusOf = (rep, id) => rep.rows.find((r) => r.id === id)?.status;
  const failing = (rep) => JSON.stringify({ rows: rep.rows.filter((r) => !PASSING.has(r.status)).slice(0, 4).map((r) => [r.id, r.status, r.notes?.[0]]), p: rep.runProblems.slice(0, 3) });

  // ── control pair and freeze ──
  // b@S1 differs only in the screen (load-sensitive); c@S1 differs at 1 worker too (unstable); broken@S1 and ns@S1 invalid
  const C = ctlRun({ p1: { 'b@S1': { img: dot(base, 1, 1) } }, p2: { 'c@S1': { img: dot(base, 20, 12) } } });
  const R = loadRun(C); const v = controlVerdicts(R);
  check('2b.7', 'control: flagged by the screen, equal in three 1-worker attempts on both passes → load-sensitive', v.get('b@S1').kind === 'load-sensitive', v.get('b@S1').kind);
  check('2b.7', 'control: different in the 1-worker attempts → unstable', v.get('c@S1').kind === 'unstable');
  const F = freezeTo(C);
  check('2b.2', 'freeze of a complete, re-measured control run succeeds and binds the lists to it', !!F.out && readJson(path.join(F.out, 'lists.json')).binding.controlRunDigest === R.digest, F.res.problems?.join('; '));
  check('2b.12', 'the mask is exact: a 1-pixel instability masks 1 pixel (no 16-px tiles, no margin)', F.res.exclusions['c@S1']?.area === 1);
  check('2b.10', 'a frozen invalid holds class, full signature, identity and image hash', F.res.invalid['broken@S1']?.class === 'story-error' && F.res.invalid['broken@S1'].signature.length === 1 && !!F.res.invalid['broken@S1'].identity && !!F.res.invalid['broken@S1'].image?.sha256);
  check('2c.17', 'a frozen never-settles holds its image and the exact pixels that moved on the control', F.res.invalid['ns@S1']?.image?.movingArea === 1 && stableJson(F.res.invalid['ns@S1'].image.movingRuns) === stableJson([[5, 25, 1]]), JSON.stringify(F.res.invalid['ns@S1']?.image ?? F.res.problems));
  const before = fs.readdirSync(root).length; const bad = freezeTo(C, noBlanks);
  check('2b.2', 'a failed freeze writes nothing', !bad.out && !bad.res.ok && fs.readdirSync(root).length === before);
  check('2b.8', 'a single-colour control capture absent from the reviewed blank list refuses the freeze', bad.res.problems.some((p) => /single-colour image/.test(p)));
  check('2b.8', 'a blank proposal cannot stand in for a reviewed list', throwsLike(() => loadBlanks((() => { const f = path.join(root, 'prop.json'); fs.writeFileSync(f, JSON.stringify({ schema: 'pixel-sweep-blanks/1', proposal: true, ids: {} })); return f; })()), /not a reviewed blank list/));
  const Cpart = syntheticRun(root, { name: nm('ctlpart'), role: 'control', list: listFile, passes: 2, part: { name: 'p', filter: 'a', ids: ['a@S1'] }, attempts: { '1.0': recsFor({}, ['a@S1']), '2.0': recsFor({}, ['a@S1']) } });
  { const Rp = loadRun(Cpart); writeScreen(Cpart, { runDigest: Rp.digest, side: 'control-pair', total: 1, flagged: [] }); }
  check('2b.2', 'a part is never frozen as the control (the full inventory is required)', !freezeLists(loadRun(Cpart), loadBlanks(blanksFile)).ok);
  const Ccand = syntheticRun(root, { name: nm('ctlx'), role: 'candidate', list: listFile, passes: 2, attempts: { '1.0': recsFor(), '2.0': recsFor() } });
  check('2b.2', 'only a run with the control role is frozen', !freezeLists(loadRun(Ccand), loadBlanks(blanksFile)).ok);
  const Cnoscreen = syntheticRun(root, { name: nm('ctln'), role: 'control', list: listFile, passes: 2, attempts: { '1.0': recsFor(), '2.0': recsFor() } });
  check('2b.6', 'a run without a completed screen record is never frozen', !freezeLists(loadRun(Cnoscreen), loadBlanks(blanksFile)).ok);
  const voidOver = Object.fromEntries(fillers.slice(0, 5).map((id) => [id, { img: dot(base, 3, 3) }]));
  const Cvoid = syntheticRun(root, { name: nm('ctlv'), role: 'control', list: listFile, passes: 2, attempts: { '1.0': recsFor(), '2.0': recsFor(voidOver) } });
  { const Rv = loadRun(Cvoid); writeScreen(Cvoid, { runDigest: Rv.digest, side: 'control-pair', total: Rv.selected.length, flagged: controlFlags(Rv) }); }
  { const sv = readJson(path.join(Cvoid, 'screen.json')); check('2b.6', 'the count is information on a control too: 6 disagreeing flags of 106 (5 pixel, 1 never-settles; the same-way invalid broken@S1 not counted) give broad, never void', sv.void === false && sv.broad === true && sv.ruleCount === 6 && !throwsLike(() => controlVerdicts(loadRun(Cvoid)), /./), JSON.stringify({ void: sv.void, broad: sv.broad, ruleCount: sv.ruleCount })); }
  parseArgs(['verify', '--run', Cvoid, '--list', listFile]);
  check('2c.4', 'verify exits 1 for a run whose flagged ids are not re-measured', (await muteAsync(() => verifyCmd())) === 1);
  { const sv = path.join(Cvoid, 'screen.json'); const t = readJson(sv); t.broad = false; fs.writeFileSync(sv, JSON.stringify(t)); check('2b.6', 'a control screen record whose broad is not what the count gives is refused', throwsLike(() => loadScreen(loadRun(Cvoid)), /inconsistent \(broad\)/)); }
  const Ciso = syntheticRun(root, { name: nm('iso'), role: 'control', list: listFile, passes: 2, part: { name: 'isolated', filter: '^a@S1$', ids: ['a@S1'] }, attempts: { '1.0': recsFor({ 'a@S1': { img: undefined, problems: [problem('page-blocked', 'page-blocked', 'page blocked: x')] } }, ['a@S1']), '2.0': recsFor({ 'a@S1': { img: undefined, problems: [problem('page-blocked', 'page-blocked', 'page blocked: x')] } }, ['a@S1']) } });
  { const Ri = loadRun(Ciso); writeScreen(Ciso, { runDigest: Ri.digest, side: 'control-pair', total: 1, flagged: controlFlags(Ri) }); }
  check('2b.6', 'an isolated one-capture part with its capture flagged is not void: the rule\'s total is the list\'s', (() => { try { loadScreen(loadRun(Ciso)); return true; } catch { return false; } })());
  check('2b.6', 'screenVoid is flagged × 20 > total, with no override (44 pages: 2 pass, 3 void)', screenVoid(3, 44) && !screenVoid(2, 44) && !OPTS.capture.value.includes('--remeasure-max'));
  const Csize = ctlRun({ p2: { 'c@S1': { img: img(32, 17, () => [1, 2, 3, 255]) } } });
  check('2b.12', 'a size change between control captures can never be frozen: the id is not judged (size-changes)', (() => { const r = freezeLists(loadRun(Csize), loadBlanks(blanksFile)); return r.inconsistent?.['c@S1']?.kind === 'size-changes' && !r.exclusions['c@S1'] && !r.problems.some((p) => /size changes/.test(p)); })());
  const Clook = ctlRun({ p2: { 'a@S1': { identity: { fonts: ['Inter|400|normal'], probe: { look: 'default' } } } } });
  check('2b.11', 'a required identity key (look) can never be frozen: the id is not judged (inconsistent-control), never exempted', (() => { const r = freezeLists(loadRun(Clook), loadBlanks(blanksFile)); return r.ok && r.inconsistent['a@S1']?.kind === 'required-identity-differs' && /\/identity\/probe/.test(r.inconsistent['a@S1'].problem) && !r.identity['a@S1'] && !r.exclusions['a@S1']; })(), JSON.stringify(freezeLists(loadRun(Clook), loadBlanks(blanksFile)).problems));
  const Cinv2 = ctlRun({ p2: { 'broken@S1': { problems: [ERR('failure indicator: Storybook error display (another text)')] } } });
  check('2b.10', 'invalid with different failure signatures across the control captures is never frozen: the id is not judged (inconsistent-control)', (() => { const r = freezeLists(loadRun(Cinv2), loadBlanks(blanksFile)); return r.ok && r.inconsistent['broken@S1']?.kind === 'invalid-mixed' && !r.invalid['broken@S1']; })());
  const toolP = () => ({ img: undefined, problems: [problem('tool', 'capture-threw', 'capture threw: ErrorBoundary fallback check broke')] });
  const Ctool = ctlRun({ p1: { 'a@S1': toolP() }, p2: { 'a@S1': toolP() }, att1: () => ({ 'a@S1': toolP() }) });
  check('2b.10', 'a tool failure mentioning ErrorBoundary stays class tool and is never frozen', reasonClass([problem('tool', 'capture-threw', 'capture threw: ErrorBoundary fallback check broke')]) === 'tool' && !freezeLists(loadRun(Ctool), loadBlanks(blanksFile)).ok);

  // ── 2c.3: identity exemptions are whole observed tuples ──
  const F400 = ['Inter|400|normal'], F47 = ['Inter|400|normal', 'Inter|700|normal'];
  const Cfont = ctlRun({ p2: { 'a@S1': { identity: { fonts: F47 } } } });
  const Ff = freezeTo(Cfont);
  check('2c.3', 'an exempted key freezes the whole values observed on the control', stableJson(Ff.res.identity['a@S1']) === stableJson({ keys: ['/identity/fonts'], tuples: [[JSON.stringify(F400)], [JSON.stringify(F47)]].sort((p, q) => (stableJson(p) < stableJson(q) ? -1 : 1)) }), JSON.stringify(Ff.res.identity));
  const fontCase = (fonts) => { const o = { 'a@S1': { identity: { fonts } } }; return cmp(Cfont, Ff.out, [candRun(Cfont, Ff.out, { p: o, attK: () => o, attC: (k) => (k % 2 ? {} : { 'a@S1': { identity: { fonts: F47 } } }) }).dir]); };
  let rep = fontCase([]);
  check('2c.3', 'losing every font fails on an exempted key (no vacuous subset)', !rep.ok && statusOf(rep, 'a@S1') === 'identity-mismatch', failing(rep));
  rep = fontCase(['Inter|700|normal']);
  check('2c.3', 'a value never observed whole on the control ([Inter 700] alone) fails', !rep.ok && statusOf(rep, 'a@S1') === 'identity-mismatch', failing(rep));
  rep = fontCase(['Comic Sans|900|normal']);
  check('2b.11', 'a font set never seen on the control fails even on an exempted key', !rep.ok && statusOf(rep, 'a@S1') === 'identity-mismatch');
  rep = fontCase(F47);
  check('2c.3', 'a value observed on the control passes on the exempted key', rep.ok, failing(rep));
  check('2c.3', 'a duplicate member in a control capture is never exempted: the id is not judged (duplicate-members)', (() => { const r = freezeLists(loadRun(ctlRun({ p2: { 'a@S1': { identity: { fonts: ['Inter|400|normal', 'Inter|400|normal'] } } } })), loadBlanks(blanksFile)); return r.inconsistent?.['a@S1']?.kind === 'duplicate-members' && !r.identity['a@S1']; })());
  const ex2 = (fonts, ext) => ({ identity: { fonts }, requests: { failed: [], external: ext, fonts: [] } });
  const C2k = ctlRun({ p1: { 'a@S1': ex2(F400, ['http://a.test']) }, p2: { 'a@S1': ex2(F47, ['http://b.test']) }, att1: () => ({ 'a@S1': ex2(F400, ['http://a.test']) }) });
  const F2k = freezeTo(C2k);
  const k2 = (f, e) => { const o = { 'a@S1': ex2(f, e) }; return cmp(C2k, F2k.out, [candRun(C2k, F2k.out, { p: o, attK: () => o, attC: () => ({ 'a@S1': ex2(F400, ['http://a.test']) }) }).dir]); };
  rep = k2(F400, ['http://b.test']);
  check('2c.3', 'two keys that vary together: a combination never observed in one control capture fails', !!F2k.out && !rep.ok && statusOf(rep, 'a@S1') === 'identity-mismatch', failing(rep));
  rep = k2(F47, ['http://b.test']);
  check('2c.3', 'two keys that vary together: an observed combination passes', rep.ok, failing(rep));

  // ── candidate against the control ──
  const Ld = F.out;
  check('2b.2', 'lists bound to another control run are refused', throwsLike(() => loadLists(Ld, loadRun(Cfont)), /another control run/));
  const k1 = candRun(C, Ld);
  rep = cmp(C, Ld, [k1.dir]);
  check('—', 'an equal candidate passes (frozen invalid reproduced, reviewed blank, flagged ids re-measured)', rep.ok, failing(rep));
  check('2b.1', 'compare takes no overlay: nothing from a candidate run can replace the control', !OPTS.compare.value.includes('--control-overlay') && !OPTS.compare.multi.includes('--control-overlay'));
  rep = cmp(C, Ld, [candRun(C, Ld, { p: { 'a@S1': { img: dot(base, 2, 2, [254, 255, 255, 255]) } } }).dir]);
  check('—', 'threshold 0: one channel off by 1 in one pixel fails', !rep.ok && statusOf(rep, 'a@S1') === 'differs');
  const red = { 'a@S1': { img: dot(base, 2, 2) } };
  rep = cmp(C, Ld, [candRun(C, Ld, { p: red, attK: (k) => (k === 2 ? red : {}) }).dir]);
  check('2b.7', 'a difference that one of the three 1-worker attempts shows is a difference', !rep.ok && statusOf(rep, 'a@S1') === 'differs');
  rep = cmp(C, Ld, [candRun(C, Ld, { p: red, attK: () => ({}) }).dir]);
  check('2b.7', 'equal in all three 1-worker attempts on both sides, the control unchanged → load-sensitive, counted next to the control\'s count', rep.ok && statusOf(rep, 'a@S1') === 'load-sensitive' && rep.loadSensitive.candidate === 1 && rep.loadSensitive.control === 1, JSON.stringify(rep.loadSensitive) + failing(rep));
  // 2c.2: the retries never replace the frozen control, never erase a tool failure, never overrule a one-worker screen
  rep = cmp(C, Ld, [candRun(C, Ld, { p: red, attK: () => red, attC: () => red }).dir]);
  check('2c.2', 'a control that drifted (all three re-measured controls equal the changed candidate) is a refusal, never load-sensitive', !rep.ok && statusOf(rep, 'a@S1') === 'control-drifted' && rep.runProblems.some((p) => /drifted/.test(p)), failing(rep));
  rep = cmp(C, Ld, [candRun(C, Ld, { p: { 'a@S1': toolP() }, attK: () => ({}) }).dir]);
  check('2c.2', 'a tool failure on the screen, then three clean one-worker attempts on both sides: passes as retried-after-tool-failure, counted, never load-sensitive', rep.ok && statusOf(rep, 'a@S1') === 'retried-after-tool-failure' && rep.screenToolFailures.candidate === 1 && rep.loadSensitive.candidate === 0, failing(rep));
  rep = cmp(C, Ld, [candRun(C, Ld, { p: { 'a@S1': toolP() }, attK: (k) => (k === 2 ? { 'a@S1': toolP() } : {}) }).dir]);
  check('2c.2', 'a tool failure in a one-worker attempt is never a pass', !rep.ok && statusOf(rep, 'a@S1') === 'invalid-candidate', failing(rep));
  rep = cmp(C, Ld, [candRun(C, Ld, { p: { 'broken@S1': { img: undefined, problems: [toolP().problems[0]] } }, attK: () => ({}) }).dir]);
  check('narrow-a.2', 'a frozen invalid id with a parallel tool error, then three retries invalid like the frozen entry: counted as a screen tool failure, never load-sensitive', rep.ok && statusOf(rep, 'broken@S1') === 'retried-after-tool-failure' && rep.loadSensitive.candidate === 0 && rep.screenToolFailures.candidate === 1, failing(rep));
  { const Ct = ctlRun({ p1: { 'a@S1': toolP() } }); const Ft = freezeTo(Ct);
    check('narrow-a.2', 'a control with a tool failure on pass 1 and clean one-worker attempts freezes, the failure counted (not as load-sensitive)', !!Ft.out && Ft.res.counts.screenToolFailures === 1 && Ft.res.counts.loadSensitive === 0, JSON.stringify(Ft.res.counts ?? Ft.res.problems));
    const Ct2 = ctlRun({ p1: { 'a@S1': toolP() }, att2: (k) => (k === 3 ? { 'a@S1': toolP() } : {}) });
    { const r = freezeTo(Ct2).res; check('narrow-a.2', 'a control capture whose one-worker attempts are not all clean is never frozen: it is not judged (kind partly-tool), counted apart', r.inconsistent?.['a@S1']?.kind === 'partly-tool' && !r.invalid['a@S1'] && !r.exclusions['a@S1'], JSON.stringify(r.problems.slice(0, 2))); } }
  rep = cmp(C, Ld, [candRun(C, Ld, { p: red, attK: () => ({}), extra: { workers: 1 } }).dir]);
  check('2c.2', 'a one-worker screen is authoritative: clean retries do not overrule it', !rep.ok && statusOf(rep, 'a@S1') === 'differs', failing(rep));
  { const kA = candRun(C, Ld, { p: red, attK: () => ({}) }); const kB = candRun(C, Ld, { p: red, attK: () => ({}) });
    fs.renameSync(path.join(kB.dir, 'control-remeasure'), path.join(root, nm('stash'))); fs.cpSync(path.join(kA.dir, 'control-remeasure'), path.join(kB.dir, 'control-remeasure'), { recursive: true });
    rep = cmp(C, Ld, [kB.dir]);
    check('2c.2', 'a control re-measurement transplanted from another candidate run is refused', !rep.ok && rep.runProblems.some((p) => /another candidate run or screen/.test(p)), failing(rep)); }
  const inMask = { 'c@S1': { img: dot(base, 20, 12) } };
  rep = cmp(C, Ld, [candRun(C, Ld, { p: inMask, attK: () => inMask }).dir]);
  const r5 = rep.rows.find((r) => r.id === 'c@S1');
  check('2b.12', 'a difference inside the exact mask passes and is still shown, marked excluded', rep.ok && r5.excludedPixels === 1 && !!(r5.attempts?.some((a) => a.diff) || r5.diff), JSON.stringify({ s: r5.status, e: r5.excludedPixels }) + failing(rep));
  const nextTo = { 'c@S1': { img: dot(base, 21, 12) } };
  rep = cmp(C, Ld, [candRun(C, Ld, { p: nextTo, attK: () => nextTo }).dir]);
  check('2b.12', 'one pixel next to the mask fails', !rep.ok && statusOf(rep, 'c@S1') === 'differs');
  const vite = { 'broken@S1': { img: errImg, problems: [problem('story-error', 'vite-overlay', 'failure indicator: Vite error overlay')] } };
  rep = cmp(C, Ld, [candRun(C, Ld, { p: vite, attK: () => vite }).dir]);
  check('2b.10', 'a frozen story error that becomes a Vite overlay (same class, other signature) fails', !rep.ok && statusOf(rep, 'broken@S1') === 'frozen-invalid-signature-changed', failing(rep));
  // 2c.17: a frozen invalid is reproduced whole: image, identity, signature with its numbers and duplicates
  const brk = (o) => ({ 'broken@S1': { img: errImg, problems: [ERR()], ...o } });
  rep = cmp(C, Ld, [candRun(C, Ld, { p: brk({ img: dot(errImg, 30, 1) }), attK: () => brk({ img: dot(errImg, 30, 1) }) }).dir]);
  check('2c.17', 'a frozen story error whose image changes fails', !rep.ok && statusOf(rep, 'broken@S1') === 'frozen-invalid-image-changed', failing(rep));
  rep = cmp(C, Ld, [candRun(C, Ld, { p: brk({ img: undefined }), attK: () => brk({ img: undefined }) }).dir]);
  check('2c.17', 'a frozen story error that loses its image fails (absence is never a wildcard)', !rep.ok && statusOf(rep, 'broken@S1') === 'frozen-invalid-image-changed', failing(rep));
  rep = cmp(C, Ld, [candRun(C, Ld, { p: brk({ requests: { failed: ['net::ERR_FAILED /x.js'], external: [], fonts: [] } }), attK: () => brk({ requests: { failed: ['net::ERR_FAILED /x.js'], external: [], fonts: [] } }) }).dir]);
  check('2c.17', 'a frozen story error with another failed request fails (identity is compared whole)', !rep.ok && statusOf(rep, 'broken@S1') === 'frozen-invalid-identity-changed', failing(rep));
  rep = cmp(C, Ld, [candRun(C, Ld, { p: brk({ problems: [ERR(), ERR()] }), attK: () => brk({ problems: [ERR(), ERR()] }) }).dir]);
  check('2c.17', 'a frozen story error that now occurs twice fails (duplicates are kept in the signature)', !rep.ok && statusOf(rep, 'broken@S1') === 'frozen-invalid-signature-changed', failing(rep));
  const nsK = (pxl) => ({ 'ns@S1': { img: dot(nsImg(10), pxl[0], pxl[1], [1, 2, 3, 255]), panel: nsImg(10), problems: [NS(7)] } });
  rep = cmp(C, Ld, [candRun(C, Ld, { p: nsK([25, 5]), attK: () => nsK([25, 5]) }).dir]);
  check('2c.17', 'a frozen never-settles that differs only in the pixels that moved on the control passes', rep.ok, failing(rep));
  rep = cmp(C, Ld, [candRun(C, Ld, { p: nsK([26, 5]), attK: () => nsK([26, 5]) }).dir]);
  check('2c.17', 'a frozen never-settles whose image changes outside those pixels fails', !rep.ok && statusOf(rep, 'ns@S1') === 'frozen-invalid-image-changed', failing(rep));
  check('2c.17', 'HTTP 404 and 500 have different signatures; source positions and ports do not count', normaliseText('answered 404') !== normaliseText('answered 500') && normaliseText('at http://127.0.0.1:65216/assets/context-Drzu805s.js:1:154') === normaliseText('at http://127.0.0.1:6006/assets/context-AbCdEf12.js:9:99'));
  check('2c.17', 'a signature is recomputed from code and text, never read from the record', stableJson(signatureOf([{ ...ERR(), signature: 'forged' }])) === stableJson(signatureOf([ERR()])));
  const black = { 'a@S1': { img: img(32, 16, () => [0, 0, 0, 255]) } };
  rep = cmp(C, Ld, [candRun(C, Ld, { p: black, attK: () => black }).dir]);
  check('2b.8', 'a candidate image that turns into one colour is invalid unless reviewed as a blank', !rep.ok && statusOf(rep, 'a@S1') === 'uniform-unapproved');
  { const big = { 'a@S1': { img: img(40, 20, (x) => [9, x, 9, 255]) } }; rep = cmp(C, Ld, [candRun(C, Ld, { p: big, attK: () => big }).dir]); const row = rep.rows.find((r) => r.id === 'a@S1');
    const pn = row?.attempts?.find((a) => a.diff)?.diff ?? row?.diff; const panel = pn ? decodePng(fs.readFileSync(path.join(rep._out, pn))) : null;
    check('2c.36', 'a size difference writes a padded three-panel image (both images, difference panel)', statusOf(rep, 'a@S1') === 'size-differs' && panel?.width === 32 + 40 + 40 + 16 && panel?.height === 20, `${statusOf(rep, 'a@S1')} ${panel?.width}x${panel?.height}`); }

  // ── 2c.1 / 2c.13: one candidate is one receipted build; the control's build is decided by receipts ──
  const pA = ids.filter((id) => id < 'f050'), pB = ids.filter((id) => !pA.includes(id));
  const partOf = (only, extra = {}) => { const k = candRun(C, Ld, { only, extra: { part: { name: only[0], filter: only[0], ids: only }, ...extra } }); return k.dir; };
  rep = cmp(C, Ld, [partOf(pA), partOf(pB)]);
  check('2c.1', 'a candidate split into two parts of one build passes', rep.ok, failing(rep));
  rep = cmp(C, Ld, [partOf(pA), partOf(pB, { build: 'build-B2' })]);
  check('2c.1', 'two parts of two different builds are refused (no passing candidate is a mix)', !rep.ok && rep.runProblems.some((p) => /two parts of one side differ in build/.test(p)), failing(rep));
  rep = cmp(C, Ld, [partOf(pA), partOf(pB, { receipt: syntheticReceipt('build-B', 'rc-other') })]);
  check('2c.1', 'two parts of one tree but two receipts (two builds) are refused', !rep.ok && rep.runProblems.some((p) => /differ in receipt/.test(p)), failing(rep));
  rep = cmp(C, Ld, [partOf(pA), partOf(pB, { probeOptions: { look: 'x' } })]);
  check('2c.15', 'two candidate parts with different probe options are refused', !rep.ok && rep.runProblems.some((p) => /differ in options/.test(p)), failing(rep));
  rep = cmp(C, Ld, [candRun(C, Ld, { extra: { build: 'build-A', receipt: syntheticReceipt('build-A') } }).dir]);
  check('2c.13', 'a candidate with the control\'s own receipt is refused outside --diagnostic', !rep.ok && rep.runProblems.some((p) => /control's own build/.test(p)), failing(rep));
  rep = cmp(C, Ld, [candRun(C, Ld, { extra: { build: 'build-A', receipt: syntheticReceipt('build-A', 'rc-fresh', '/synthetic/fresh-build') } }).dir]);
  check('2c.13', 'a separate build with a byte-identical tree and its own receipt is a valid candidate (M0)', rep.ok, failing(rep));
  rep = cmp(C, Ld, [candRun(C, Ld, { extra: { receipt: null } }).dir]);
  check('2c.13', 'a candidate without a build receipt is refused', !rep.ok && rep.runProblems.some((p) => /needs build receipts/.test(p)), failing(rep));
  { const bd = path.join(root, 'build-x'); fs.mkdirSync(path.join(bd, 'assets'), { recursive: true }); fs.writeFileSync(path.join(bd, 'index.html'), '<p>x</p>'); fs.writeFileSync(path.join(bd, 'assets', 'a.js'), '1');
    const ar = path.join(root, 'pkg.tgz'); fs.writeFileSync(ar, 'archive-1'); const rc = makeReceipt({ root: bd, archive: ar });
    const t0 = treeManifest(bd); const ok0 = receiptHolds(rc, bd, t0.digest).length === 0;
    fs.writeFileSync(path.join(bd, 'assets', 'sentinel.txt'), 'never requested'); const t1 = treeManifest(bd);
    const afterSentinel = receiptHolds(rc, bd, t1.digest); fs.rmSync(path.join(bd, 'assets', 'sentinel.txt'));
    fs.writeFileSync(ar, 'archive-2'); const afterArchive = receiptHolds(rc, bd, treeManifest(bd).digest);
    const copy = path.join(root, 'build-copy'); fs.cpSync(bd, copy, { recursive: true }); const afterMove = receiptHolds(rc, copy, treeManifest(copy).digest);
    check('2c.13', 'a receipt holds for its build and stops holding when a file is added, the archive changes or another directory serves a copy', ok0 && afterSentinel.some((p) => /served tree/.test(p)) && afterArchive.some((p) => /archive/.test(p)) && afterMove.some((p) => /served root/.test(p)), JSON.stringify([afterSentinel, afterArchive, afterMove]));
    const map = treeManifest(bd).map; check('2c.13', 'served bytes are looked up in the tree by path (directories → index.html)', treeKey(map, '/') === 'index.html' && treeKey(map, '/assets/a.js') === 'assets/a.js' && treeKey(map, '/assets/b.js') === null); }

  // ── recipes, inventories, masks, hooks (2c.14, 2c.15) ──
  rep = cmp(C, Ld, [candRun(C, Ld, { extra: { toolSha: 'another-tool' } }).dir]);
  check('2b.9', 'a candidate captured by another tool version is refused', !rep.ok && rep.runProblems.some((p) => /differ in tool/.test(p)));
  rep = cmp(C, Ld, [candRun(C, Ld, { extra: { profile: { ...PROFILES.gate, browserArgs: BASE_ARGS.filter((a) => a !== '--disable-gpu') } } }).dir]);
  check('2b.23', 'a candidate with another profile (GPU raster) is refused', !rep.ok && rep.runProblems.some((p) => /differ in (profile|browser)/.test(p)));
  rep = cmp(C, Ld, [candRun(C, Ld, { extra: { probeInputs: { ...NO_INPUTS, shared: { atRestData: 'changed' } } } }).dir]);
  check('2c.15', 'a changed shared probe input (imported data) is refused', !rep.ok && rep.runProblems.some((p) => /differ in inputs/.test(p)), failing(rep));
  rep = cmp(C, Ld, [candRun(C, Ld, { extra: { probeInputs: { ...NO_INPUTS, own: { themeSheet: 'the candidate theme' } } } }).dir]);
  check('2c.15', 'a declared side-specific input (the candidate\'s own theme sheet) may differ between the sides', rep.ok, failing(rep));
  rep = cmp(C, Ld, [candRun(C, Ld, { extra: { approvedOrigins: ['https://fonts.example'] } }).dir]);
  check('2c.15', 'approved origins are part of the recipe: a side-only origin is refused', !rep.ok && rep.runProblems.some((p) => /differ in approvedOrigins/.test(p)), failing(rep));
  rep = cmp(C, Ld, [candRun(C, Ld, { p: red, remeasure: false }).dir]);
  check('2b.6', 'flagged ids without their 1-worker attempts on both sides fail', !rep.ok);
  rep = cmp(C, Ld, [candRun(C, Ld, { p: red, attK: () => ({}), remOver: { remeasureOf: 'another-control' } }).dir]);
  check('2b.1', 'a control re-measurement bound to another control is refused', !rep.ok && rep.runProblems.some((p) => /control re-measurement is bound to another control/.test(p)));
  rep = cmp(C, Ld, [candRun(C, Ld, { p: red, attK: () => ({}), remOver: { probe: { ...R.run.probe, sha256: 'candidate-probe' } } }).dir]);
  check('2b.4', 'a control re-measurement made with another recipe (the candidate\'s probe) is refused', !rep.ok && rep.runProblems.some((p) => /control re-measurement used another recipe/.test(p)), failing(rep));
  rep = cmp(C, Ld, [candRun(C, Ld, { p: red, attK: () => ({}), remOver: { approvedOrigins: [] , probe: { ...R.run.probe, options: { other: '1' } } } }).dir]);
  check('2c.15', 'a control re-measurement with other probe options than the control run is refused', !rep.ok && rep.runProblems.some((p) => /control re-measurement used another recipe/.test(p)), failing(rep));
  const kPart = partOf(['a@S1']);
  rep = cmp(C, Ld, [kPart]);
  check('2b.3', 'a candidate part alone fails the full inventory check, every missing id reported', !rep.ok && rep.counts['missing-in-candidate'] === ids.length - 1);
  rep = cmp(C, Ld, [C]);
  check('2b.5', 'the control compared with itself is refused outside --diagnostic', !rep.ok && rep.runProblems.some((p) => /control run itself|role control/.test(p)));
  { const sb = path.join(root, 'sb'); fs.mkdirSync(sb); const idx = (n) => ({ v: 5, entries: Object.fromEntries(Array.from({ length: n }, (_, i) => [`s${i}`, { id: `s${i}`, type: 'story' }]).concat([['d', { id: 'd', type: 'docs' }]])) });
    fs.writeFileSync(path.join(sb, 'index.json'), JSON.stringify(idx(3)));
    const lst = (inventory, nStories) => { const f = path.join(root, nm('inv') + '.json'); fs.writeFileSync(f, JSON.stringify({ inventory, captures: Array.from({ length: nStories }, (_, i) => ['A', 'B'].map((u) => ({ id: `s${i}@${u}`, story: `s${i}`, setup: u }))).flat() })); return loadList(f); };
    const side = { staticDir: sb };
    const full = checkInventory(lst({ kind: 'storybook-index', complete: true, setups: ['A', 'B'] }, 3), side);
    const sample = checkInventory(lst({ kind: 'storybook-index', complete: false, setups: ['A', 'B'] }, 1), side);
    const short = checkInventory(lst({ kind: 'storybook-index', complete: true, setups: ['A', 'B'] }, 2), side);
    const none = checkInventory(lst(undefined, 3), side);
    fs.writeFileSync(path.join(sb, 'index.json'), JSON.stringify(idx(4)));
    const extraInBuild = checkInventory(lst({ kind: 'storybook-index', complete: true, setups: ['A', 'B'] }, 3), side);
    check('2c.14', 'a gating list is the build\'s complete story × setup inventory: a sample, a short list, an undeclared list or a story only in the build never gates', full.ok && !sample.ok && !short.ok && !none.ok && !extraInBuild.ok && extraInBuild.missingFromList.includes('s3'), JSON.stringify({ full, short: short.problem, extra: extraInBuild.problem })); }
  const listOf = (caps, extra = {}) => { const f = path.join(root, nm('l') + '.json'); fs.writeFileSync(f, JSON.stringify({ captures: caps, ...extra })); return f; };
  check('2c.14', 'a story capture cannot override its expectation or navigate elsewhere', throwsLike(() => loadList(listOf([{ id: 's', story: 's', expect: { story: 'other' } }])), /story capture takes no/) && throwsLike(() => loadList(listOf([{ id: 's', story: 's', steps: [{ goto: '/other' }] }])), /story capture takes no/));
  check('2c.14', 'a selector mask the list does not approve is refused in a gate run; an approved one is accepted', throwsLike(() => checkMasks(loadList(listOf([{ id: 's', story: 's', mask: ['#storybook-root'] }]))), /not in gate.approvedMasks/) && !throwsLike(() => checkMasks(loadList(listOf([{ id: 's', story: 's', mask: ['.clock'] }], { gate: { approvedMasks: { '.clock': 'live clock, reviewed' } } }))), /./));
  { const c = { id: 'r', steps: [{ goto: '/private' }], expect: { selector: 'main' } }; const side = { baseUrl: 'http://x.test', approvedOrigins: [] };
    const ex = { ...c.expect, url: intendedUrl(c, side) };
    const at = (u) => assertionProblems(c, { url: u, overlays: [], preparing: [], busy: [], attributes: {}, classes: {}, text: {}, selector: true, fontStatus: 'loaded' }, ex, side, false);
    check('2c.14', 'a goto-only route capture must end at its goto URL: a same-origin redirect to a login page fails', at('http://x.test/login').some((p) => p.code === 'url-identity') && at('http://x.test/private').length === 0); }
  const probeFile = (name, src) => { const f = path.join(root, name); fs.writeFileSync(f, src); return f; };
  check('2c.15', 'a required hook exported as null is refused (a hook is a function or absent)', await rejectsLike(() => loadProbe(probeFile('p-null.mjs', 'export const assert = null; export const context = async () => {};'), {}, { gate: { requiredHooks: ['assert'] }, meta: {} }), /export assert is null, not a function/));
  check('2b.16', 'a capture list that requires a hook the probe lacks is refused', await rejectsLike(() => loadProbe(null, {}, { gate: { requiredHooks: ['classifyFailedRequest'] } }), /requires probe hooks/));
  probeFile('p-data.mjs', 'export const data = 1;'); fs.writeFileSync(path.join(root, 'p-sheet.css'), 'a{}');
  check('2c.15', 'a gate probe must declare its inputs', await rejectsLike(() => loadProbe(probeFile('p-none.mjs', 'export async function assert() { return { problems: [], identity: {} }; }'), {}, { gate: {}, meta: {} }, { gate: true }), /declares its inputs/));
  check('2c.15', 'a gate probe that imports a module it does not declare is refused', await rejectsLike(() => loadProbe(probeFile('p-undecl.mjs', "import { data } from './p-data.mjs';\nexport const inputs = () => ({});\n"), {}, { gate: {}, meta: {} }, { gate: true }), /does not declare/));
  { const pr = await loadProbe(probeFile('p-decl.mjs', `import { data } from './p-data.mjs';\nexport const inputs = ({ options }) => ({ shared: { data: ${JSON.stringify(path.join(root, 'p-data.mjs'))} }, own: { sheet: options.sheet }, sharedOptions: ['look'] });\n`), { sheet: path.join(root, 'p-sheet.css'), look: 'classic' }, { gate: {}, meta: {} }, { gate: true });
    check('2c.15', 'declared inputs are hashed into the recipe, shared and own apart', pr.inputs.shared.data === sha256(fs.readFileSync(path.join(root, 'p-data.mjs'))) && pr.inputs.own.sheet === sha256('a{}') && stableJson(pr.inputs.sharedOptions) === '["look"]', JSON.stringify(pr.inputs)); }
  check('2b.16', 'a probe assert that returns null is a tool problem, not a pass', (await runAssert({ assert: async () => null }, null, {}, null, {})).problems[0]?.class === 'tool');
  const cf = await Promise.all([async () => null, async () => { throw new Error('x'); }, () => 42, async () => 'prefetch'].map((h) => classifyFailure({ classifyFailedRequest: h }, () => ({}))));
  check('2b.16', 'async classifiers are awaited; null classifies nothing; a rejection or a non-string is a recorded error', cf[0].label === null && !cf[0].error && cf[1].label === null && /threw/.test(cf[1].error) && cf[2].label === null && /returned 42/.test(cf[2].error) && cf[3].label === 'prefetch');
  check('2b.10', 'untyped probe problems are class tool; typed ones keep an allowed class only', probeProblem('ErrorBoundary fallback shown').class === 'tool' && probeProblem({ class: 'story-error', code: 'error-boundary', text: 'x' }).class === 'story-error' && probeProblem({ class: 'made-up', code: 'x', text: 'y' }).class === 'tool');

  // ── 2c.22: known requests are exact and complete ──
  const fin = (u, status, method = 'GET', step = 0) => ({ url: `http://x${u}`, method, status, step });
  check('2c.22', 'GET /api/a is not satisfied by /api/another', checkKnownRequests(['/api/a'], [fin('/api/another', 200)]).some((p) => p.code === 'known-request-missing') && !requestMatches('http://x/api/another', '/api/a'));
  check('2b.15', 'a 500 for /api/a fails even when /api/another answered 200', checkKnownRequests(['/api/a'], [fin('/api/a', 500), fin('/api/another', 200)]).length === 1);
  check('2c.22', 'a failed exact request fails even when a prefix succeeded', checkKnownRequests(['/api/a'], [fin('/api/a/b', 200)], [{ url: 'http://x/api/a', method: 'GET', step: 0, failure: 'net::ERR_FAILED' }]).some((p) => p.code === 'known-request-failed'));
  check('2c.22', 'allowed statuses can be a list; the query is matched when the entry has one', checkKnownRequests([{ url: '/api/a', status: [200, 304] }], [fin('/api/a', 304)]).length === 0 && checkKnownRequests(['/api/a?x=1'], [fin('/api/a?x=2', 200)]).length === 1);
  check('2b.15', 'every matching response is checked, by method and step', checkKnownRequests(['/api/a'], [fin('/api/a', 200), fin('/api/a', 500)]).length === 1 && checkKnownRequests([{ url: '/api/a', method: 'POST', step: 1 }], [fin('/api/a', 200, 'GET', 1), fin('/api/a', 200, 'POST', 0)]).length === 1);
  check('2c.22', 'fonts are evidence as path → body hash: two swapped font bodies differ', comparedIdentity({ requests: { fonts: [['/a.woff2', 'h1'], ['/b.woff2', 'h2']] } })['/requests/fonts'] !== comparedIdentity({ requests: { fonts: [['/a.woff2', 'h2'], ['/b.woff2', 'h1']] } })['/requests/fonts']);
  check('2c.22', 'a route capture that names a request by substring is refused', throwsLike(() => loadList(listOf([{ id: 'r', url: '/x', expect: { selector: 'main' }, requests: ['api/a'] }])), /exact/));

  // ── evidence integrity (2c.4, 2c.16, 2c.36) ──
  const kT = candRun(C, Ld);
  fs.writeFileSync(path.join(kT.dir, 'pass-1/attempt-0/png', `${fileSafe('a@S1')}.png`), encodePng(dot(base, 0, 0)));
  check('2b.3', 'a PNG replaced after its attempt was written fails (bytes re-hashed)', throwsLike(() => cmp(C, Ld, [kT.dir]), /do not match their record/));
  const cpRun = (src) => { const d = path.join(root, nm('copy')); fs.cpSync(src, d, { recursive: true }); return d; };
  { const C4 = cpRun(C); const L4 = freezeTo(C4).out; fs.rmSync(path.join(C4, 'pass-2/attempt-0/png', `${fileSafe('f010@S1')}.png`));
    check('2c.4', 'an unflagged control PNG deleted after the freeze is refused (every PNG is re-read)', throwsLike(() => loadRun(C4), /missing PNG/) && !!L4); }
  { const C4 = cpRun(C); const L4 = freezeTo(C4).out; const f = path.join(C4, 'pass-1/attempt-0/attempt.json'); const j = readJson(f); const r = j.records.find((x) => x.id === 'a@S1'); const png = encodePng(red['a@S1'].img); fs.writeFileSync(path.join(C4, r.file), png); r.sha256 = sha256(png); fs.writeFileSync(f, JSON.stringify(j));
    check('2c.4', 'a control record and image replaced after the freeze (hash updated) are refused: the lists bind every attempt', throwsLike(() => loadLists(L4, loadRun(C4)), /not the ones the lists were frozen from|recorded screen flags/)); }
  { const k = candRun(C, Ld, { p: red, attK: () => ({}) }); const f = path.join(k.dir, 'screen.json'); const s = readJson(f); s.flagged = []; s.void = false; s.broad = false; s.remeasured = false; s.ruleCount = 0; s.confirm = []; fs.writeFileSync(f, JSON.stringify(s));
    let msg = ''; try { const rr = cmp(C, Ld, [k.dir]); msg = rr.ok ? 'PASSED' : rr.runProblems.join(' | '); } catch (e) { msg = e.message; }
    check('2c.4', 'a candidate screen with a flag dropped (void, broad and remeasured corrected) is refused: flags are derived again', /recorded screen flags are not/.test(msg), msg); }
  { const C4 = cpRun(C); fs.cpSync(path.join(C4, 'pass-1/attempt-3'), path.join(C4, 'pass-1/attempt-4'), { recursive: true });
    check('2c.4', 'an extra attempt is refused', throwsLike(() => loadRun(C4), /more attempts than|bound to another|pass\/attempt numbers/)); }
  { const C4 = cpRun(C); fs.rmSync(path.join(C4, 'pass-2/attempt-2'), { recursive: true });
    check('2c.4', 'a removed attempt is refused', throwsLike(() => loadRun(C4), /attempt-2 missing/)); }
  { const C4 = cpRun(C); const f = path.join(C4, 'pass-1/attempt-1/attempt.json'); const j = readJson(f); const r = j.records[0]; const r0 = readJson(path.join(C4, 'pass-1/attempt-0/attempt.json')).records.find((x) => x.id === r.id); r.file = r0.file; r.sha256 = r0.sha256; fs.writeFileSync(f, JSON.stringify(j));
    check('2c.4', 'a record that points at another attempt\'s PNG is refused', throwsLike(() => loadRun(C4), /points outside its attempt/)); }
  { const C4 = cpRun(C); const r = readJson(path.join(C4, 'pass-1/attempt-1/attempt.json')).records.find((x) => x.id === 'ns@S1'); fs.writeFileSync(path.join(C4, r.settle.lastChange.panel), encodePng(white));
    check('2c.36', 'a replaced last-change panel is refused (panels are verified like images)', throwsLike(() => loadRun(C4), /do not match their record/));
    fs.rmSync(path.join(C4, r.settle.lastChange.panel)); check('2c.36', 'a deleted last-change panel is refused', throwsLike(() => loadRun(C4), /missing PNG/)); }
  const sr = (name, recs) => syntheticRun(root, { name: nm(name), role: 'candidate', list: listFile, passes: 1, build: 'build-B', attempts: { '1.0': recs } });
  check('2b.3', 'a duplicate record id is refused', throwsLike(() => loadRun(sr('kd', [...recsFor(), { id: 'a@S1', img: base }])), /duplicate record a@S1/));
  check('2b.3', 'a record for another story is refused', throwsLike(() => loadRun(sr('kw', recsFor({ 'a@S1': { over: { story: 'other' } } }))), /is for story other/));
  check('2b.3', 'a record marked valid despite problems is refused', throwsLike(() => loadRun(sr('kl', recsFor({ 'a@S1': { problems: [ERR()], over: { valid: true } } }))), /validity contradicts/));
  check('2b.3', 'a valid record without settled image evidence is refused', throwsLike(() => loadRun(sr('ks', recsFor({ 'a@S1': { over: { settle: { tries: 20, settled: false } } } }))), /without settled image evidence/));
  check('2b.3', 'an empty capture list is refused', throwsLike(() => loadList(listOf([])), /empty/));
  check('2b.3', 'an attempt-0 that misses an id of the selection is refused, naming the id', throwsLike(() => loadRun(sr('km', recsFor().slice(1))), /missing a@S1/));
  const kb = sr('kb', recsFor()); { const f = path.join(kb, 'pass-1/attempt-0/attempt.json'); const j = readJson(f); j.buildAfter = { ...j.buildAfter, treeDigest: 'build-C' }; fs.writeFileSync(f, JSON.stringify(j)); }
  check('2b.5', 'an attempt whose served build differs before/after is refused', throwsLike(() => loadRun(kb), /served build is not the run/));
  const kr = sr('kr', recsFor()); { const f = path.join(kr, 'pass-1/attempt-0/attempt.json'); const j = readJson(f); j.receiptDigest = 'another'; fs.writeFileSync(f, JSON.stringify(j)); }
  check('2c.13', 'an attempt captured under another build receipt is refused', throwsLike(() => loadRun(kr), /another build receipt/));
  const kp2 = sr('kn', recsFor()); { const f = path.join(kp2, 'pass-1/attempt-0/attempt.json'); const j = readJson(f); j.pass = 2; fs.writeFileSync(f, JSON.stringify(j)); }
  check('2b.9', 'an attempt that carries another pass number than its place is refused', throwsLike(() => loadRun(kp2), /pass\/attempt numbers/));
  { const kt = sr('kt', recsFor()); fs.writeFileSync(path.join(kt, 'teardown-failed.json'), '{}'); check('2c.32', 'a run whose probe teardown failed is never read', throwsLike(() => loadRun(kt), /teardown failed/)); }
  check('2c.32', 'a teardown that rejects or never ends fails the side', !(await closeSide({ probe: { teardown: async () => { throw new Error('x'); } } })) && (await closeSide({ probe: { teardown: async () => {} } })) && !(await muteAsync(() => closeSide({ probe: { teardown: () => new Promise(() => {}) } }))));
  // lists: exactly three named files, regenerated from the control at every read (2c.16)
  { const tl = cpRun(Ld); const l = readJson(path.join(tl, 'lists.json')); delete l.files['exclusions.json']; fs.writeFileSync(path.join(tl, 'lists.json'), JSON.stringify(l));
    check('2c.16', 'lists.json that drops a file digest is refused', throwsLike(() => loadLists(tl, R), /exactly exclusions.json/)); }
  { const tl = cpRun(Ld); const f = path.join(tl, 'exclusions.json'); const j = readJson(f); j.entries['c@S1'] = { ...j.entries['c@S1'], area: 512, runs: Array.from({ length: 16 }, (_, y) => [y, 0, 32]) }; fs.writeFileSync(f, JSON.stringify(j)); const l = readJson(path.join(tl, 'lists.json')); l.files['exclusions.json'] = sha256(fs.readFileSync(f)); fs.writeFileSync(path.join(tl, 'lists.json'), JSON.stringify(l));
    check('2c.16', 'an exclusion widened to the whole image with consistent digests is refused (the lists are regenerated)', throwsLike(() => loadLists(tl, R), /exclusions are not what the control gives/)); }
  { const tl = cpRun(Ld); fs.writeFileSync(path.join(tl, 'extra.json'), '{}'); const l = readJson(path.join(tl, 'lists.json')); l.files['extra.json'] = sha256('{}'); fs.writeFileSync(path.join(tl, 'lists.json'), JSON.stringify(l));
    check('2c.16', 'lists.json naming a fourth file is refused', throwsLike(() => loadLists(tl, R), /exactly exclusions.json/)); }
  { const ld = loadLists(Ld, R); parseArgs(['compare', '--control', C, '--lists', Ld, '--candidate', k1.dir, '--out', path.join(root, nm('rx')), '--expect-lists', 'not-the-approved-digest']);
    check('2c.16', 'compare --expect-lists pins the approved lists digest', await rejectsLike(() => compareCmd(), /not the approved --expect-lists/) && ld.digest.length === 64); }
  parseArgs(['freeze', '--run', C, '--out', path.join(root, nm('fz')), '--blank-control', blanksFile]);
  check('2c.16', 'freeze needs --previous-lists or --first-approval', await rejectsLike(() => freezeCmd(), /exactly one of --previous-lists/));
  check('2c.16', 'shrink check: a previous approval without c@S1 refuses its new exclusion', (() => { const r = freezeLists(loadRun(C), loadBlanks(blanksFile), loadListsFile(Ff.out)); return !r.ok && r.problems.some((p) => /shrink check: exclusion c@S1 is new/.test(p)); })());
  { const prev = { exclusions: { entries: { x: { width: 2, height: 2, runs: [[1, 0, 1]] } }, identity: {} }, invalid: { entries: { y: { class: 'story-error', signature: ['a'], identity: {}, image: null } } }, blanks: { ids: {} } };
    const p1 = shrinkProblems({ exclusions: { x: { width: 3, height: 2, runs: [[0, 2, 1]] } }, identity: {}, invalid: {} }, prev, { ids: {} });
    const p2 = shrinkProblems({ exclusions: {}, identity: {}, invalid: { y: { class: 'story-error', signature: ['b'], identity: {}, image: null } } }, prev, { ids: {} });
    const p3 = shrinkProblems({ exclusions: {}, identity: {}, invalid: {} }, prev, { ids: { z: { color: [1, 1, 1, 255] } } });
    check('2c.16', 'shrink check sees a change of image width (offset 2 of width 2 vs width 3), a changed invalid reason and a new blank', p1.some((p) => /changes image size/.test(p)) && p2.some((p) => /changes its signature/.test(p)) && p3.some((p) => /reviewed blank z/.test(p)), JSON.stringify([p1, p2, p3])); }
  { const Cout = ctlRun({ p2: { 'c@S1': { img: dot(dot(base, 3, 3), 20, 12) } }, att2: () => ({ 'c@S1': { img: dot(base, 20, 12) } }) });
    const Fo = freezeTo(Cout); const e = Fo.res.exclusions?.['c@S1'];
    check('2c.16', 'a screen-only outlier next to a real instability is not frozen: the mask holds only the pixels that differed between one-worker captures', e?.area === 1 && stableJson(e.runs) === stableJson([[12, 20, 1]]), JSON.stringify(e ?? Fo.res.problems)); }
  // merge (2c.1/15/36)
  const mk = (name, extra, only) => { const d = syntheticRun(root, { name: nm(name), role: 'control', list: listFile, passes: 2, attempts: { '1.0': recsFor({}, only), '2.0': recsFor({}, only) }, part: { name, filter: name, ids: only }, ...extra }); const x = loadRun(d); const fl = controlFlags(x); synthRemeasureControl(d, x, fl, (pp, k, ids) => recsFor({}, ids)); writeScreen(d, { runDigest: x.digest, side: 'control-pair', total: x.selected.length, flagged: fl }); return d; };
  const part1 = ['a@S1', ...fillers.slice(0, 50)]; const rest = ids.filter((id) => !part1.includes(id));
  check('2b.9', 'merge refuses parts captured by another tool version', throwsLike(() => mergeRuns([loadRun(mk('m1', {}, part1)), loadRun(mk('m2', { toolSha: 'old' }, rest))], L0, path.join(root, nm('mo')), []), /differ in tool/));
  check('2c.15', 'merge refuses control parts with different probe options', throwsLike(() => mergeRuns([loadRun(mk('m1', {}, part1)), loadRun(mk('m2', { probeOptions: { look: 'x' } }, rest))], L0, path.join(root, nm('mo')), []), /differ in options/));
  check('2c.1', 'merge refuses control parts of two builds', throwsLike(() => mergeRuns([loadRun(mk('m1', {}, part1)), loadRun(mk('m2', { build: 'build-A2' }, rest))], L0, path.join(root, nm('mo')), []), /differ in build/));
  check('2b.3', 'merge refuses an incomplete union and names the missing ids', throwsLike(() => mergeRuns([loadRun(mk('m3', {}, rest))], L0, path.join(root, nm('mo')), []), /in no part: a@S1/));
  check('2b.19', 'merge copies files: the merged control shares no inode with a part, and reads back with every check', (() => { const p1 = mk('i1', {}, part1), p2 = mk('i2', {}, rest); const o = path.join(root, nm('mi')); mute(() => mergeRuns([loadRun(p1), loadRun(p2)], L0, o, [])); const M = loadRun(o); const r = M.attempts[1][0].byId.get('a@S1'); controlVerdicts(M); return fs.statSync(inRun(M.root, r.file)).ino !== fs.statSync(path.join(p1, 'pass-1/attempt-0/png', `${fileSafe('a@S1')}.png`)).ino; })());
  { const mkD = (name, only, over) => { const d = syntheticRun(root, { name: nm(name), role: 'control', list: listFile, passes: 2, attempts: { '1.0': recsFor({}, only), '2.0': recsFor(over, only) }, part: { name, filter: name, ids: only } }); const x = loadRun(d); const fl = controlFlags(x); synthRemeasureControl(d, x, fl, (pp, k, ids2) => recsFor(pp === 2 ? over : {}, ids2)); writeScreen(d, { runDigest: x.digest, side: 'control-pair', total: x.selected.length, flagged: fl }); return d; };
    const ov = (list) => Object.fromEntries(list.map((id) => [id, { img: dot(base, 4, 4) }]));
    const o = path.join(root, nm('mv')); let ok = true; try { mute(() => mergeRuns([loadRun(mkD('v1', part1, ov(fillers.slice(0, 4)))), loadRun(mkD('v2', rest, ov(fillers.slice(60, 64))))], L0, o, [])); } catch (e) { ok = e.message; }
    const sm = ok === true ? readJson(path.join(o, 'screen.json')) : {};
    check('2b.6', 'merge is never refused by count: parts with 8 + ns disagreeing flags together (× 20 > 106) merge, the count recorded as broad', ok === true && sm.void === false && sm.broad === true && sm.ruleCount >= 8, String(ok)); }
  // 2c.38: a diagnostic is never a PASS
  { const out = path.join(root, nm('diag')); parseArgs(['compare', '--control', C, '--lists', Ld, '--candidate', candRun(C, Ld, { extra: { build: 'build-A', receipt: syntheticReceipt('build-A') } }).dir, '--out', out, '--diagnostic']);
    const lines = []; console.log = (...m) => lines.push(m.join(' ')); let code; try { code = await compareCmd(); } finally { console.log = quiet; }
    const j = readJson(path.join(out, 'report.json')); const html = fs.readFileSync(path.join(out, 'report.html'), 'utf8');
    check('2c.38', 'a diagnostic self-build compare exits 3, prints DIAGNOSTIC (never PASS), and its report says gate false, verdict DIAGNOSTIC', code === 3 && lines.some((l) => /DIAGNOSTIC \(not a gate\)/.test(l)) && !lines.some((l) => /\bPASS\b/.test(l)) && j.gate === false && j.verdict === 'DIAGNOSTIC' && /DIAGNOSTIC, not a gate/.test(html) && !/>Pixel sweep: PASS</.test(html), `${code} ${lines.filter((l) => /compare:/.test(l)).join('|')}`); }
  // 2c.32: a stalled capture blames the page only on positive evidence (fake browser, page and context)
  { const fake = ({ pageAnswers, answerFrom = pageAnswers ? 0 : Infinity, responsive }) => { const pend = []; let ev = 0; const never = () => new Promise((ok, no) => pend.push(no)); const page = { on() {}, evaluate: () => (ev++ >= answerFrom ? Promise.resolve(1) : never()), goto: never };
      const ctx = { addInitScript: async () => {}, route: async () => {}, newPage: async () => page, close: async () => { for (const no of pend.splice(0)) no(new Error('Target closed')); } };
      let i = 0; return { generation: 0, relaunches: 0, newContext: async () => ctx, responsive: async () => responsive[Math.min(i++, responsive.length - 1)], recover: async () => {}, isConnected: () => true }; };
    const side = { list: L0, probe: {}, state: null, probeOptions: {}, profile: { ...PROFILES.gate, captureTimeout: 300, timeout: 1000 }, baseUrl: STATIC_ORIGIN, staticDir: root, approvedOrigins: [] };
    const cap = L0.byId.get('a@S1'); const att = { pass: 1, attempt: 0, workers: 1, dir: root, dirRel: 'x' };
    const blocked = await muteAsync(() => captureOne(fake({ pageAnswers: false, responsive: [true] }), cap, side, att));
    const paused = await muteAsync(() => captureOne(fake({ pageAnswers: false, responsive: [false, true] }), cap, side, att));
    const answering = await muteAsync(() => captureOne(fake({ pageAnswers: true, responsive: [true] }), { ...cap, story: null, url: '/x', steps: [{ goto: '/x' }] }, side, att));
    const pauseEnds = await muteAsync(() => captureOne(fake({ answerFrom: 1, responsive: [true] }), cap, side, att));
    check('2c.32', 'a page that twice answers no script while the browser answers is page-blocked; a browser pause, a page that misses one script then answers, or a page that answers is a tool failure', reasonClass(blocked.problems) === 'page-blocked' && reasonClass(paused.problems) === 'tool' && reasonClass(pauseEnds.problems) === 'tool' && reasonClass(answering.problems) === 'tool', JSON.stringify([blocked.problems, paused.problems, pauseEnds.problems, answering.problems].map((p) => p.map((x) => x.code)))); }
  // 2c.37: animated images are found by content
  { const gif = (frames) => { const fr = (idx) => [0x21, 0xf9, 4, 0, 50, 0, 0, 0, 0x2c, 0, 0, 0, 0, 1, 0, 1, 0, 0, 2, 2, idx ? 0x4c : 0x44, 1, 0]; return Uint8Array.from([...Buffer.from('GIF89a'), 1, 0, 1, 0, 0x80, 0, 0, 255, 0, 0, 0, 0, 255, ...Array.from({ length: frames }, (_, i) => fr(i % 2)).flat(), 0x3b]); };
    const apng = Buffer.concat([PNG_SIG, Buffer.from([0, 0, 0, 13]), Buffer.from('IHDR'), Buffer.alloc(13), Buffer.alloc(4), Buffer.from([0, 0, 0, 8]), Buffer.from('acTL'), Buffer.alloc(8), Buffer.alloc(4)]);
    check('2c.37', 'animated images are detected by content: a 2-frame GIF, an APNG; a 1-frame GIF and a plain PNG are not animated', animatedKind(gif(2)) === 'gif' && animatedKind(gif(1)) === null && animatedKind(apng) === 'apng' && animatedKind(encodePng(base)) === null); }
  // CLI, outputs, static, Date, masks, shot
  check('2b.17', 'a route capture without a destination marker is refused', throwsLike(() => loadList(listOf([{ id: 'r', url: '/x' }])), /destination marker/));
  check('2b.21', 'unknown options, repeated options and out-of-range numbers are usage errors', throwsLike(() => parseArgs(['compare', '--againts', 'x']), /unknown option/) && throwsLike(() => parseArgs(['compare', '--out', 'a', '--out', 'b']), /given twice/) && throwsLike(() => { parseArgs(['capture', '--workers', '0']); intArg('--workers', 1, 1, 16); }, /integer/));
  parseArgs(['capture', '--role', 'control', '--list', listFile, '--out', path.join(root, nm('nr')), '--static-dir', root]);
  check('2c.13', 'a control or candidate capture without --build-receipt is a usage error', await rejectsLike(() => captureCmd(), /needs --build-receipt/));
  check('2b.21', 'the entry check compares real paths (works through a symlink)', (() => { const l = path.join(root, 'link.mjs'); fs.symlinkSync(TOOL_FILE, l); return isMainCheck(l) && !isMainCheck(listFile); })());
  parseArgs(['selftest']);
  check('2b.19', 'an output that exists, overlaps an input or lies outside the evidence roots is refused', throwsLike(() => freshOut(root), /exists/) && throwsLike(() => freshOut(path.join(C, 'sub'), [C]), /overlaps/) && throwsLike(() => freshOut(path.join(os.homedir(), `pixel-sweep-not-allowed-${randomUUID()}`)), /outside the evidence roots/));
  check('2b.19', 'files are never overwritten in place', throwsLike(() => writeFileAtomic(listFile, 'x'), /refusing to overwrite/));
  const sroot = path.join(root, 'site'); fs.mkdirSync(sroot); fs.writeFileSync(path.join(sroot, 'a.txt'), 'a'); fs.mkdirSync(path.join(root, 'site-secret')); fs.writeFileSync(path.join(root, 'site-secret', 's.txt'), 's'); fs.symlinkSync(path.join(root, 'site-secret', 's.txt'), path.join(sroot, 'link.txt'));
  check('2b.24', 'static files: sibling prefixes, encoded traversal and symlinks out of the root are refused', resolveStatic(sroot, '/a.txt').status === 200 && resolveStatic(sroot, '/..%2fsite-secret/s.txt').status !== 200 && resolveStatic(sroot, '/../site-secret/s.txt').status !== 200 && resolveStatic(sroot, '/link.txt').status === 403);
  const w = { performance }; new Function('window', 'performance', `${flowingDate.toString()}; flowingDate(Date.parse('2026-01-15T12:00:00Z'));`)(w, performance);
  check('2b.23', 'Date() stays callable, Date.now() is an integer, new Date() starts at the fixed time, instanceof holds', typeof w.Date() === 'string' && Number.isInteger(w.Date.now()) && new w.Date().getUTCFullYear() === 2026 && new w.Date(0).getTime() === 0 && new w.Date() instanceof Date);
  check('2b.23', 'the gate profile cannot be overridden', throwsLike(() => { parseArgs(['capture', '--browser-arg', '--enable-gpu']); resolveProfile(); }, /gate profile is fixed/));
  // ── point D: a candidate screen is never void by count; rows are always written; a broad stable difference is a FAIL ──
  { const broadP = Object.fromEntries(fillers.slice(0, 10).map((id) => [id, { img: dot(base, 30, 14) }]));
    const k1 = candRun(C, Ld, { p: broadP, extra: { workers: 1 } }); const s1 = readJson(path.join(k1.dir, 'screen.json'));
    check('2d.D', 'a one-worker candidate screen flagging 10 of 106 is not void, and every flagged id is re-measured', s1.void === false && s1.broad === true && s1.remeasured === true && fs.existsSync(path.join(k1.dir, 'control-remeasure')), JSON.stringify({ void: s1.void, broad: s1.broad, remeasured: s1.remeasured }));
    const r1 = cmp(C, Ld, [k1.dir]);
    check('2d.D', 'a broad stable difference (one-worker screen) is a FAIL with one row per capture and each differing capture named', !r1.ok && r1.verdict === 'FAIL' && r1.rows.length === ids.length && fillers.slice(0, 10).every((id) => statusOf(r1, id) === 'differs') && !r1.runProblems.some((p) => /void/.test(p)), failing(r1));
    const k8 = candRun(C, Ld, { p: broadP }); const s8 = readJson(path.join(k8.dir, 'screen.json'));
    check('narrow-a.D', 'the count decides nothing on the candidate path: a parallel screen flagging 10 of 106 is re-measured in full', s8.void === false && s8.broad === true && s8.remeasured === true && fs.existsSync(path.join(k8.dir, 'control-remeasure')));
    const r8 = cmp(C, Ld, [k8.dir]);
    check('narrow-a.D', 'a broad stable difference on a parallel screen is a FAIL with its rows, each confirmed by its one-worker attempts', !r8.ok && r8.rows.length === ids.length && fillers.slice(0, 10).every((id) => statusOf(r8, id) === 'differs' && r8.rows.find((r) => r.id === id).attempts?.length === ATTEMPTS), failing(r8));
    const f8 = path.join(k8.dir, 'screen.json'); const t8 = readJson(f8); t8.remeasured = false; fs.writeFileSync(f8, JSON.stringify(t8));
    let m8 = ''; try { const rr = cmp(C, Ld, [k8.dir]); m8 = rr.ok ? 'PASSED' : rr.runProblems.join(' | ') + ` rows ${rr.rows.length}`; } catch (e) { m8 = e.message; }
    check('2d.D', 'a candidate screen record that denies its re-measurement is refused, and the rows are still written', /candidate screen record inconsistent/.test(m8) && new RegExp(`rows ${ids.length}$`).test(m8), m8);
    const Cv2 = syntheticRun(root, { name: nm('ctlv2'), role: 'control', list: listFile, passes: 2, attempts: { '1.0': recsFor(), '2.0': recsFor(voidOver) } });
    { const Rv = loadRun(Cv2); writeScreen(Cv2, { runDigest: Rv.digest, side: 'control-pair', total: Rv.selected.length, flagged: controlFlags(Rv) }); }
    const Cb = ctlRun({ p2: voidOver }); const Fb = freezeTo(Cb);
    check('2d.D', 'a control pair disagreeing with itself in more than 5 % is not void: re-measured with one worker, it freezes (5 exclusions), the count recorded', readJson(path.join(Cv2, 'screen.json')).void === false && readJson(path.join(Cb, 'screen.json')).broad === true && !!Fb.out && Fb.res.counts.excluded === 5, JSON.stringify(Fb.res.problems?.slice(0, 3))); }
  // ── narrow-a 4/17: an attempt the plan requires is never skipped, and an attempt that was made always counts ──
  { const k1 = candRun(C, Ld, { p: red, attK: () => red, attC: () => ({}), extra: { workers: 1 } });
    fs.rmSync(path.join(k1.dir, 'pass-1', 'attempt-3'), { recursive: true });
    let m = ''; try { const rr = cmp(C, Ld, [k1.dir]); m = rr.ok ? 'PASSED' : `${statusOf(rr, 'a@S1')}`; } catch (e) { m = e.message; }
    check('narrow-a.4', 'a one-worker candidate without its third attempt is never a pass (not-remeasured fails, or the run is refused)', m !== 'PASSED', m);
    const kq = candRun(C, Ld, { p: { 'a@S1': { img: dot(base, 7, 7) } }, attK: (k) => (k === 2 ? { 'a@S1': { img: dot(base, 7, 7) } } : { 'a@S1': { img: dot(base, 7, 7) } }), attC: () => ({}), extra: { workers: 1 } });
    const kr = candRun(C, Ld, { p: {}, extra: { workers: 1 } });
    check('narrow-a.17', 'unflagged ids need no attempt; a one-worker screen equal to the control passes without retries', cmp(C, Ld, [kr.dir]).ok && !fs.existsSync(path.join(kr.dir, 'pass-1', 'attempt-1')));
    const kf = candRun(C, Ld, { p: brk({ img: dot(errImg, 30, 1) }), attK: (k) => (k === 2 ? brk({ img: dot(errImg, 30, 2) }) : brk({ img: dot(errImg, 30, 1) })), attC: () => ({}), extra: { workers: 1 } });
    const rf = cmp(C, Ld, [kf.dir]);
    check('narrow-a.17', 'a frozen invalid id whose one-worker retry 2 changes one pixel fails (the attempt that was made counts over the screen)', !rf.ok && /frozen-invalid-image-changed/.test(statusOf(rf, 'broken@S1') ?? ''), failing(rf));
    parseArgs(['verify', '--run', kq.dir, '--list', listFile]);
    check('narrow-a.4', 'verify of a candidate without --against is a usage error (its flags can only be derived against the control)', await rejectsLike(() => verifyCmd(), /--against/));
    const kv = candRun(C, Ld, { p: red, remeasure: false }); const fv = path.join(kv.dir, 'screen.json'); const tv = readJson(fv); Object.assign(tv, { flagged: [], void: false, broad: false, remeasured: false, ruleCount: 0, confirm: [] }); fs.writeFileSync(fv, JSON.stringify(tv));
    parseArgs(['verify', '--run', kv.dir, '--list', listFile, '--against', C]);
    check('narrow-a.4', 'verify re-derives a candidate\'s flags: an unfinished candidate with its flags cleared exits 1', (await muteAsync(() => verifyCmd())) === 1); }
  // ── point C: captures invalid the same way are confirmed by one one-worker look (F7: 48 of 56 flags) ──
  { const busy = (o = {}) => ({ img: base, problems: [problem('busy', 'busy', 'busy at rest: 1 spinner', 'busy at rest')], ...o });
    const invIds = fillers.slice(0, 8); const invP = Object.fromEntries(invIds.map((id) => [id, busy()]));
    const Cc = ctlRun({ p1: invP, p2: invP, att1: () => invP, att2: () => invP }); const Rc = loadRun(Cc); const sc = readJson(path.join(Cc, 'screen.json'));
    const plan = controlPlan(Rc, sc.flagged);
    check('C', 'control, parallel passes: an id invalid the same way in both is confirmed by ONE one-worker attempt (pass 1 attempt 1), not three per pass', invIds.every((id) => plan.confirmed.includes(id)) && !Rc.attempts[2][1]?.ids.some((id) => invIds.includes(id)) && Rc.attempts[1][1].ids.filter((id) => invIds.includes(id)).length === invIds.length && !Rc.attempts[1][2]?.ids.some((id) => invIds.includes(id)), JSON.stringify({ confirmed: plan.confirmed?.length, a2: Rc.attempts[2][1]?.ids.length }));
    check('C', 'the same-way invalid ids do not count against the 5 % rule (8 + ns of 106 is not void) and the screen says how many were confirmable', sc.void === false && sc.confirm.length === invIds.length + 1 && sc.ruleCount === sc.flagged.length - sc.confirm.length, JSON.stringify({ void: sc.void, confirm: sc.confirm.length, rc: sc.ruleCount }));
    const Fc = freezeTo(Cc);
    check('C', 'a confirmed invalid id is frozen with class, signature, identity and image', !!Fc.out && invIds.every((id) => Fc.res.invalid[id]?.class === 'busy' && !!Fc.res.invalid[id].image?.sha256) && Fc.res.counts.confirmedInvalid === invIds.length + 1, JSON.stringify(Fc.res.problems ?? Fc.res.counts));
    const C1 = ctlRun({ p1: invP, p2: invP, extra: { workers: 1 } }); const R1 = loadRun(C1);
    check('C', 'control, one-worker passes: no further attempt for a same-way invalid id (the passes are the one-worker looks)', !R1.attempts[1][1]?.ids.some((id) => invIds.includes(id)) && controlVerdicts(R1).get(invIds[0]).kind === 'confirmed-invalid', JSON.stringify(R1.attempts[1][1]?.ids.slice(0, 5)));
    const Cesc = ctlRun({ p1: invP, p2: invP, att1: (k) => (k === 1 ? { ...invP, [invIds[0]]: { img: base } } : invP), att2: () => invP }); const Re = loadRun(Cesc); const pe = controlPlan(Re, readJson(path.join(Cesc, 'screen.json')).flagged);
    check('C', 'a confirmation that comes back valid escalates to the full attempts on both passes', pe.escalated.includes(invIds[0]) && [1, 2].every((p) => [1, 2, 3].every((k) => Re.attempts[p][k]?.ids.includes(invIds[0]))) && freezeTo(Cesc).res.inconsistent[invIds[0]]?.kind === 'partly-invalid', JSON.stringify(pe.escalated));
    const Cdiff = ctlRun({ p1: { [invIds[0]]: busy() }, p2: { [invIds[0]]: { img: base, problems: [problem('not-ready', 'not-ready', 'not ready after 30000 ms', 'not ready')] } } }); const Rd = loadRun(Cdiff);
    check('C', 'an id invalid in different ways in the two passes still gets three attempts per pass', [1, 2].every((p) => [1, 2, 3].every((k) => Rd.attempts[p][k]?.ids.includes(invIds[0]))));
    const Ctl = ctlRun({ p1: { [invIds[0]]: toolP() }, p2: { [invIds[0]]: toolP() } }); const Rt = loadRun(Ctl); const ft = readJson(path.join(Ctl, 'screen.json')).flagged.find((f) => f.id === invIds[0]);
    check('C', 'a tool failure invalid the same way in both passes is never confirmed away: reason invalid:tool, full attempts, counted against the 5 % rule', ft?.reasons.join() === 'invalid:tool' && [1, 2].every((p) => [1, 2, 3].every((k) => Rt.attempts[p][k]?.ids.includes(invIds[0]))) && readJson(path.join(Ctl, 'screen.json')).ruleCount >= 1);
    // forged: a run whose screen claims fewer confirmations, or whose attempts skip the escalation
    const Cf = ctlRun({ p1: invP, p2: invP }); const ff = path.join(Cf, 'screen.json'); const tf = readJson(ff); tf.confirm = []; fs.writeFileSync(ff, JSON.stringify(tf));
    check('C', 'a forged screen record (confirm list edited) is refused by the reader', throwsLike(() => controlVerdicts(loadRun(Cf)), /screen record inconsistent/));
    const Cg = ctlRun({ p1: invP, p2: invP, att1: (k) => (k === 1 ? { ...invP, [invIds[0]]: { img: base } } : invP), att2: () => invP });
    for (const [p, k] of [[1, 2], [1, 3], [2, 1], [2, 2], [2, 3]]) { const af = path.join(Cg, `pass-${p}`, `attempt-${k}`, 'attempt.json'); const a = readJson(af); a.ids = a.ids.filter((id) => id !== invIds[0]); a.records = a.records.filter((r) => r.id !== invIds[0]); fs.writeFileSync(af, JSON.stringify(a)); }
    check('C', 'a forged "confirmed" run (escalation dropped after a valid confirmation) is refused by the reader', throwsLike(() => controlVerdicts(loadRun(Cg)), /covers other ids than the plan|bound to another run|re-measurement/));
    // candidate: confirmation on the candidate side only; none after a one-worker screen
    const Lc = Fc.out;
    const kc = candRun(Cc, Lc, { p: invP, attK: () => invP }); const rc = cmp(Cc, Lc, [kc.dir]);
    check('C', 'candidate, parallel: ids invalid exactly like the frozen entry get one one-worker attempt on the candidate side only, and pass as invalid-frozen', rc.ok && invIds.every((id) => statusOf(rc, id) === 'invalid-frozen') && !readJson(path.join(kc.dir, 'pass-1', 'attempt-2', 'attempt.json')).ids.some((id) => invIds.includes(id)) && !loadRun(path.join(kc.dir, 'control-remeasure')).selected.some((id) => invIds.includes(id)) && rc.confirmation[0].byOneAttempt === invIds.length + 1 && rc.frozenInvalidNotCompared >= invIds.length, failing(rc));
    const kc1 = candRun(Cc, Lc, { p: invP, extra: { workers: 1 } }); const rc1 = cmp(Cc, Lc, [kc1.dir]);
    check('C', 'candidate, one-worker screen: no further attempt for those ids', rc1.ok && !readJson(path.join(kc1.dir, 'pass-1', 'attempt-1', 'attempt.json')).ids.some((id) => invIds.includes(id)) && rc1.confirmation[0].byScreen === invIds.length + 1, failing(rc1));
    const kcv = candRun(Cc, Lc, { p: invP, attK: () => ({ ...invP, [invIds[0]]: { img: base } }), attC: () => invP }); const rcv = cmp(Cc, Lc, [kcv.dir]);
    check('C', 'candidate: a confirmation that comes back valid escalates (both sides, three attempts) and fails as frozen-invalid-now-valid', !rcv.ok && statusOf(rcv, invIds[0]) === 'frozen-invalid-now-valid' && loadRun(path.join(kcv.dir, 'control-remeasure')).selected.includes(invIds[0]) && [1, 2, 3].every((k) => readJson(path.join(kcv.dir, 'pass-1', `attempt-${k}`, 'attempt.json')).ids.includes(invIds[0])), failing(rcv)); }
  check('narrow-a.22', 'fonts are keyed by path and query: /font?w=400 and /font?w=700 keep both hashes', fontKey('http://x/font?w=400') !== fontKey('http://x/font?w=700') && fontKey('http://x:1/a.woff2') === '/a.woff2');
  // ── inconsistent control (C0, 2026-12-17): ids whose authoritative control captures disagree are recorded, never judged ──
  { const BUSY = (t = 'busy at rest: 1 spinner') => problem('busy', 'busy', t, 'busy at rest');
    const TOOLX = problem('tool', 'capture-threw', 'capture threw: page closed');
    const P1 = { f001: { img: base, problems: [BUSY()] }, f003: { img: base, problems: [BUSY()] }, f004: { img: base, problems: [BUSY()] } };
    const P2 = { f000: { img: base, problems: [BUSY()] }, f001: { img: dot(base, 1, 1), problems: [BUSY()] }, f002: { identity: { fonts: ['Inter|400|normal'], probe: { look: 'other' } } },
      f003: { img: base, problems: [ERR()] }, f004: { img: base, problems: [BUSY()], requests: { failed: ['net::ERR_FAILED /x.js'], external: [], fonts: [] } } };
    const k5 = (o, only) => Object.fromEntries(Object.entries(o).filter(([k]) => only.includes(k)).map(([k, v]) => [`${k}@S1`, v]));
    // two controls, so ns@S1 (always flagged) plus the inconsistent ids stay under the 5 % rule (106 ids)
    const A = ['f000', 'f002', 'f003'], B = ['f001', 'f004'];
    const Cinc = ctlRun({ p1: k5(P1, A), p2: k5(P2, A), att1: () => k5(P1, A) }), CincB = ctlRun({ p1: k5(P1, B), p2: k5(P2, B), att1: () => k5(P1, B) });
    const Fi = freezeTo(Cinc), FiB = freezeTo(CincB);
    const kinds = { 'f000@S1': ['partly-invalid', Fi], 'f001@S1': ['invalid-image-differs', FiB], 'f002@S1': ['required-identity-differs', Fi], 'f003@S1': ['invalid-mixed', Fi], 'f004@S1': ['invalid-identity-differs', FiB] };
    for (const [id, [kind, F]] of Object.entries(kinds)) { const inc = F.res.inconsistent ?? {}; check('inconsistent', `${kind} lands in inconsistent-control.json (the control freezes; the id is in no other list)`, F.res.ok && inc[id]?.kind === kind && !F.res.invalid[id] && !F.res.exclusions[id] && !F.res.identity[id] && inc[id].captures.length >= 2 && inc[id].captures.every((c) => 'valid' in c && 'sha256' in c && c.pass && c.attempt !== undefined), JSON.stringify({ problems: F.res.problems.slice(0, 3), got: inc[id] })); }
    check('inconsistent', 'lists.json names inconsistent-control.json with its digest; review.html and the counts name the number', !!Fi.out && readJson(path.join(Fi.out, 'lists.json')).files['inconsistent-control.json'] === sha256(fs.readFileSync(path.join(Fi.out, 'inconsistent-control.json'))) && readJson(path.join(Fi.out, 'lists.json')).counts.notJudged === 3 && /3 not judged/.test(fs.readFileSync(path.join(Fi.out, 'review.html'), 'utf8')));
    // the 5 % limit on the outcome: 5 ids not judged of 106 freeze, 6 do not
    { const look = (n) => Object.fromEntries(fillers.slice(20, 20 + n).map((id) => [id, { identity: { fonts: ['Inter|400|normal'], probe: { look: 'other' } } }]));
      const r5 = freezeTo(ctlRun({ p2: look(5) })).res, r6 = freezeTo(ctlRun({ p2: look(6) })).res;
      check('inconsistent', 'the 5 % limit: 5 ids not judged of 106 (× 20 = 100) freeze', r5.ok && Object.keys(r5.inconsistent).length === 5, JSON.stringify(r5.problems.slice(0, 2)));
      check('inconsistent', 'the 5 % limit: 6 ids not judged of 106 (× 20 = 120) refuse the freeze', !r6.ok && r6.problems.some((x) => /6 id\(s\) the control does not agree with itself on .* more than 5 %/.test(x)), JSON.stringify(r6.problems.slice(0, 2))); }
    // the general list (orchestrator addition B): every per-id disagreement is an entry of its own kind
    { const PB = problem('page-blocked', 'page-blocked', 'page blocked: x');
      const Cg = ctlRun({ p1: { 'f030@S1': { img: undefined, problems: [PB] }, 'f031@S1': { img: base, problems: [BUSY()] } }, p2: { 'f030@S1': { img: base, problems: [PB] }, 'f031@S1': { img: img(32, 17, (x) => (x < 4 ? [0, 98, 255, 255] : [255, 255, 255, 255])), problems: [BUSY()] }, 'f032@S1': { img: img(32, 18, (x) => (x < 4 ? [0, 98, 255, 255] : [255, 255, 255, 255])) }, 'f033@S1': { requests: { failed: ['net::ERR_FAILED /a', 'net::ERR_FAILED /a'], external: [], fonts: [] } } },
        att1: () => ({ 'f030@S1': { img: undefined, problems: [PB] }, 'f031@S1': { img: base, problems: [BUSY()] } }) });
      const g = freezeTo(Cg).res; const want = { 'f030@S1': 'image-presence-differs', 'f031@S1': 'size-changes', 'f032@S1': 'size-changes', 'f033@S1': 'duplicate-members' };
      for (const [id, kind] of Object.entries(want)) check('inconsistent', `${kind} (${id}) is an entry, not a refusal`, g.inconsistent?.[id]?.kind === kind && !g.problems.some((x) => x.startsWith(id)), JSON.stringify({ got: g.inconsistent?.[id], problems: g.problems.slice(0, 3) })); }
    // refusals that stay
    const Ct = ctlRun({ p2: { 'f000@S1': { img: undefined, problems: [TOOLX] } }, att2: () => ({ 'f000@S1': { img: undefined, problems: [TOOLX] } }) });
    { const r = freezeLists(loadRun(Ct), loadBlanks(blanksFile)); check('inconsistent', 'a tool reason in some authoritative captures only is an entry of its own kind (partly-tool), counted apart', r.ok && r.inconsistent?.['f000@S1']?.kind === 'partly-tool', JSON.stringify(r.problems.slice(0, 2))); }
    const Ctt = ctlRun({ p1: { 'f000@S1': { img: undefined, problems: [TOOLX] } }, p2: { 'f000@S1': { img: undefined, problems: [TOOLX] } }, att1: () => ({ 'f000@S1': { img: undefined, problems: [TOOLX] } }), att2: () => ({ 'f000@S1': { img: undefined, problems: [TOOLX] } }) });
    { const r = freezeLists(loadRun(Ctt), loadBlanks(blanksFile)); check('inconsistent', 'still refused: an id invalid for a tool reason in every authoritative capture', !r.ok && r.problems.some((x) => /f000@S1: invalid for a tool reason in every control capture/.test(x)) && !(r.inconsistent ?? {})['f000@S1']); }
    { const Cnr = ctlRun({ p2: { 'f000@S1': { img: dot(base, 1, 1) } }, noRemeasure: true }); const r = freezeLists(loadRun(Cnr), loadBlanks(blanksFile)); check('inconsistent', 'still refused: a flagged id that was not re-measured', !r.ok && r.problems.some((x) => /f000@S1: flagged by the screen but not re-measured/.test(x))); }
    { const r = freezeLists(loadRun(Cinc), loadBlanks(noBlanks)); check('inconsistent', 'still refused: a single-colour capture outside the reviewed blank list', !r.ok && r.problems.some((x) => /blank@S1: single-colour/.test(x))); }
    if (Fi.out) {
      // candidate side
      const kd = candRun(Cinc, Fi.out, { p: { 'f002@S1': { img: dot(base, 3, 3) }, 'f000@S1': { img: undefined, problems: [ERR()] } } });
      const r1 = cmp(Cinc, Fi.out, [kd.dir]);
      check('inconsistent', 'candidate: a difference on a listed id is not-judged, never flagged, passes and is counted', r1.ok && statusOf(r1, 'f002@S1') === 'not-judged' && statusOf(r1, 'f000@S1') === 'not-judged' && !kd.flagged.includes('f002@S1') && r1.notJudged === 3 && r1.counts['not-judged'] === 3 && /not judged/.test(reportHtml(r1)) && reportHtml(r1).includes('f002@S1'), failing(r1));
      const kc = candRun(Cinc, Fi.out, { p: { 'f010@S1': { img: dot(base, 3, 3) } } });
      const r2 = cmp(Cinc, Fi.out, [kc.dir]);
      check('inconsistent', 'candidate: the same difference on a consistent id still fails', !r2.ok && statusOf(r2, 'f010@S1') === 'differs', failing(r2));
      const km = candRun(Cinc, Fi.out, { only: ids.filter((id) => id !== 'f000@S1'), extra: { part: { name: 'p', filter: 'x', ids: ids.filter((id) => id !== 'f000@S1') } } });
      const r3 = cmp(Cinc, Fi.out, [km.dir]);
      check('inconsistent', 'candidate: a listed id missing from the candidate fails the inventory', !r3.ok && statusOf(r3, 'f000@S1') === 'missing-in-candidate', failing(r3));
      parseArgs(['verify', '--run', kd.dir, '--list', listFile, '--against', Cinc]);
      check('inconsistent', 'verify of that candidate derives the not-judged ids from the control and accepts its screen', (await muteAsync(() => verifyCmd())) === 0);
      // the fourth file is part of the frozen set
      const put = (f, j) => fs.writeFileSync(f, JSON.stringify(j));
      const copyL = () => { const d = path.join(root, nm('lcopy')); fs.cpSync(Fi.out, d, { recursive: true }); return d; };
      { const d = copyL(); fs.rmSync(path.join(d, 'inconsistent-control.json')); check('inconsistent', 'refused: lists whose inconsistent-control.json is missing', throwsLike(() => loadLists(d, loadRun(Cinc)), /no such file|ENOENT|inconsistent-control/)); }
      { const d = copyL(); const l = readJson(path.join(d, 'lists.json')); delete l.files['inconsistent-control.json']; put(path.join(d, 'lists.json'), l); check('inconsistent', 'refused: lists.json that does not name inconsistent-control.json', throwsLike(() => loadLists(d, loadRun(Cinc)), /must name exactly/)); }
      { const d = copyL(); const f = path.join(d, 'inconsistent-control.json'); const j = readJson(f); delete j.entries['f003@S1']; put(f, j); check('inconsistent', 'refused: an inconsistent-control.json changed after the freeze', throwsLike(() => loadLists(d, loadRun(Cinc)), /does not match lists.json/)); }
      { const d = copyL(); const f = path.join(d, 'inconsistent-control.json'); const j = readJson(f); delete j.entries['f003@S1']; j.count = 2; put(f, j); const l = readJson(path.join(d, 'lists.json')); l.files['inconsistent-control.json'] = sha256(fs.readFileSync(f)); put(path.join(d, 'lists.json'), l);
        check('inconsistent', 'refused: an inconsistent-control.json the control does not reproduce (digest updated too)', throwsLike(() => loadLists(d, loadRun(Cinc)), /inconsistent \(not judged\) are not what the control gives/)); }
      // shrink check
      const Cok = ctlRun(); const Fok = freezeTo(Cok);
      { const r = freezeLists(loadRun(Cinc), loadBlanks(blanksFile), loadListsFile(Fok.out)); check('inconsistent', 'shrink check: an inconsistent id the previous lists did not have is a problem', !r.ok && A.every((id) => r.problems.some((x) => x.includes(`inconsistent ${id}@S1 is new`)))); }
      { const r = freezeLists(loadRun(Cinc), loadBlanks(blanksFile), loadListsFile(Fi.out)); check('inconsistent', 'shrink check: the same inconsistent ids again pass', r.ok, JSON.stringify(r.problems.slice(0, 3))); }
      const bz = { img: base, problems: [BUSY()] };
      const Cnow = ctlRun({ p1: { 'f000@S1': bz }, p2: { 'f002@S1': { img: dot(base, 2, 2) }, 'f000@S1': bz }, att1: () => ({ 'f000@S1': bz }), att2: () => ({ 'f002@S1': { img: dot(base, 2, 2) }, 'f000@S1': bz }) });
      { const r = freezeLists(loadRun(Cnow), loadBlanks(blanksFile), loadListsFile(Fi.out)); check('inconsistent', 'shrink check: an id that was not judged may gain an exclusion or a frozen-invalid entry (judging it is narrower)', r.problems.every((x) => /ns@S1/.test(x)) && !!r.exclusions['f002@S1'] && !!r.invalid['f000@S1'], JSON.stringify(r.problems.slice(0, 3))); }
      { const r = freezeLists(loadRun(Cnow), loadBlanks(blanksFile), loadListsFile(Fok.out)); check('inconsistent', 'shrink check: the same new entries on an id that was judged are still new', !r.ok && r.problems.some((x) => /exclusion f002@S1 is new/.test(x))); }
     } else check('inconsistent', 'the candidate, lists-file and shrink cases ran (they need that control to freeze)', false, JSON.stringify(Fi.res.problems.slice(0, 3))); }
  // ── judging policy (trial3, 2026-12-18): rows on unstable control ids and drifted controls, judged as a reviewed file says ──
  { const pol = (o = {}, raw = null) => { const f = path.join(root, `${nm('policy')}.json`); fs.writeFileSync(f, raw ?? JSON.stringify({ schema: 'pixel-sweep-policy/1', reviewed: { by: 'selftest', at: '2026-12-18' }, unstableOnControl: 'exact', controlDrift: 'refuse', notJudgedLimitPercent: 10, ...o })); return f; };
    // on a tool without policies (the old-against-new run) the cases fail one by one instead of stopping the self-test
    const hasPolicy = typeof loadPolicy === 'function';
    const P = (o) => { const f = pol(o); return hasPolicy ? loadPolicy(f) : { path: f, sha256: sha256(fs.readFileSync(f)), content: readJson(f) }; };
    const out5 = { 'c@S1': { img: dot(base, 5, 5) } };                  // c@S1 is unstable on the control (1 px masked at 20,12)
    const red2 = { 'a@S1': { img: dot(base, 2, 2) } };                 // a@S1 is stable on the control
    const kU = candRun(C, Ld, { p: out5 }).dir;                                          // differs outside the mask of an unstable id
    const kD = candRun(C, Ld, { p: red2, attK: () => red2, attC: () => red2 }).dir;      // the re-measured control drifted (stable id)
    const kB = candRun(C, Ld, { p: { ...out5, ...red2 }, attK: () => ({ ...out5, ...red2 }), attC: () => red2 }).dir; // both
    const kS = candRun(C, Ld, { p: red2, attK: () => red2 }).dir;                         // a stable id that differs, control unchanged
    const r0 = cmp(C, Ld, [kU]);
    check('policy', 'without a policy compare is exact: the unstable row fails as differs, the report says "none: exact"', !r0.ok && statusOf(r0, 'c@S1') === 'differs' && r0.policy === 'none: exact' && r0.notJudgedByReason?.unstable === 0, failing(r0));
    const rE = cmp(C, Ld, [kU], { policy: P({}) });
    check('policy', 'the defaults written out (exact, refuse) judge as without a policy', !rE.ok && statusOf(rE, 'c@S1') === 'differs' && rE.policy?.content?.unstableOnControl === 'exact', failing(rE));
    const rU = cmp(C, Ld, [kU], { policy: P({ unstableOnControl: 'not-judged' }) }); const rowU = rU.rows.find((r) => r.id === 'c@S1');
    check('policy', 'unstableOnControl not-judged alone: the unstable row is not-judged-unstable, passes, keeps what it would have been', rU.ok && rowU.status === 'not-judged-unstable' && rowU.wouldBe === 'differs' && rowU.pixels > 0 && rowU.attempts?.length === 3 && rU.notJudgedByReason?.unstable === 1 && rU.unstableOnControl?.notJudged === 1 && rU.unstableOnControl?.ids >= 1, failing(rU));
    const rUd = cmp(C, Ld, [kD], { policy: P({ unstableOnControl: 'not-judged' }) });
    check('policy', 'unstableOnControl alone does not touch a drifted stable control: control-drifted, refused', !rUd.ok && statusOf(rUd, 'a@S1') === 'control-drifted' && rUd.runProblems.some((x) => /drifted/.test(x)), failing(rUd));
    const rD = cmp(C, Ld, [kD], { policy: P({ controlDrift: 'not-judged' }) }); const rowD = rD.rows.find((r) => r.id === 'a@S1');
    check('policy', 'controlDrift not-judged alone: the drifted row is not-judged-drift, passes, and no drift run problem is raised', rD.ok && rowD.status === 'not-judged-drift' && rowD.wouldBe === 'control-drifted' && !rD.runProblems.some((x) => /drifted/.test(x)) && rD.notJudgedByReason?.drift === 1, failing(rD));
    const rDu = cmp(C, Ld, [kU], { policy: P({ controlDrift: 'not-judged' }) });
    check('policy', 'controlDrift alone does not touch an unstable row that differs', !rDu.ok && statusOf(rDu, 'c@S1') === 'differs', failing(rDu));
    const full = (lim = 10) => P({ unstableOnControl: 'not-judged', controlDrift: 'not-judged', notJudgedLimitPercent: lim });
    const rB = cmp(C, Ld, [kB], { policy: full() });
    check('policy', 'both together: the unstable row and the drifted row are not judged, each by its reason', rB.ok && statusOf(rB, 'c@S1') === 'not-judged-unstable' && statusOf(rB, 'a@S1') === 'not-judged-drift' && rB.notJudgedByReason?.unstable === 1 && rB.notJudgedByReason?.drift === 1, failing(rB));
    const rS = cmp(C, Ld, [kS], { policy: full() });
    check('policy', 'a failing row on a stable control id stays red under the full policy', !rS.ok && statusOf(rS, 'a@S1') === 'differs', failing(rS));
    // the limit: 2 rows not judged of 106 (1.89 %)
    const rL1 = cmp(C, Ld, [kB], { policy: full(1.9) }), rL2 = cmp(C, Ld, [kB], { policy: full(1.8) });
    check('policy', 'the limit just under: 2 of 106 not judged with a limit of 1.9 % passes', rL1.ok && !rL1.runProblems.length, failing(rL1));
    check('policy', 'the limit just over: 2 of 106 not judged with a limit of 1.8 % is a run problem and FAIL', !rL2.ok && rL2.runProblems.some((x) => /2 of 106 rows are not judged .* more than the policy's 1.8 %/.test(x)), JSON.stringify(rL2.runProblems));
    // refused files
    const refuses = (o, raw = null) => hasPolicy && throwsLike(() => loadPolicy(pol(o, raw)), /not a judging policy|not JSON/);
    check('policy', 'refused: an unknown key', refuses({ strict: true }));
    check('policy', 'refused: no reviewer (reviewed.by missing or empty)', refuses({ reviewed: { at: '2026-12-18' } }) && refuses({ reviewed: { by: ' ', at: '2026-12-18' } }));
    check('policy', 'refused: a bad value (unstableOnControl, controlDrift, limit 0, limit 101, schema)', refuses({ unstableOnControl: 'loose' }) && refuses({ controlDrift: 'accept' }) && refuses({ notJudgedLimitPercent: 0 }) && refuses({ notJudgedLimitPercent: 101 }) && refuses({ schema: 'pixel-sweep-policy/2' }));
    check('policy', 'refused: a missing option (every choice is stated in the reviewed file)', refuses(null, JSON.stringify({ schema: 'pixel-sweep-policy/1', reviewed: { by: 'x', at: 'y' }, unstableOnControl: 'exact', controlDrift: 'refuse' })));
    // the report: policy in force, counts, html with what the row would have been; the command line takes --policy
    const pf = pol({ unstableOnControl: 'not-judged', controlDrift: 'not-judged' }); const pout = path.join(root, nm('pcmp'));
    let code = null, rj = {}, html = ''; try { parseArgs(['compare', '--control', C, '--lists', Ld, '--candidate', kB, '--out', pout, '--policy', pf]); code = await muteAsync(() => compareCmd()); rj = readJson(path.join(pout, 'report.json')); html = fs.readFileSync(path.join(pout, 'report.html'), 'utf8'); } catch (e) { code = `threw: ${e.message.slice(0, 80)}`; }
    check('policy', 'the report names the policy (path, sha256, content), the rows not judged by reason and the unstable control ids; report.html lists them with what they would have been', code === 0 && rj.policy?.sha256 === sha256(fs.readFileSync(pf)) && rj.policy.path === path.resolve(pf) && rj.policy.content.controlDrift === 'not-judged' && stableJson(rj.notJudgedByReason) === stableJson({ inconsistent: 0, unstable: 1, drift: 1 }) && rj.unstableOnControl?.notJudged === 1 && /would be differs/.test(html) && /would be control-drifted/.test(html) && /not judged by reason/.test(html), JSON.stringify({ code, p: rj.policy, n: rj.notJudgedByReason, u: rj.unstableOnControl }).slice(0, 300)); }
  // ── served-build check: a fetch that throws is tried again (lane F7 trial, 2026-12-17: one `fetch failed` on /index.json) ──
  { const http = await import('node:http'); const { spawn } = await import('node:child_process');
    const dir = path.join(root, nm('served')); fs.mkdirSync(dir); fs.writeFileSync(path.join(dir, 'index.json'), '{"v":5}'); fs.writeFileSync(path.join(dir, 'iframe.html'), '<!doctype html><p>x</p>');
    const sideOf = (port) => ({ servedRoot: dir, baseUrl: `http://127.0.0.1:${port}`, list: { captures: [{ id: 'x@S1', story: 'x' }] } });
    const serve = (onConn, body = null) => new Promise((res) => { let n = 0; const req = []; const s = http.createServer((q, r) => { req.push(q.url); r.end(body ?? fs.readFileSync(path.join(dir, q.url.slice(1)))); }); s.on('connection', (c) => onConn(c, ++n)); s.listen(0, '127.0.0.1', () => res({ s, port: s.address().port, req })); });
    const stop = (x) => { x.s.closeAllConnections?.(); x.s.close(); };
    { const x = await serve((c, n) => { if (n === 1) c.destroy(); }); let b; try { b = await servedBuild(sideOf(x.port)); } finally { stop(x); }
      check('served-retry', 'a server that drops the first connection: matches-tree, with the retry and its reason recorded', buildOk(b) && b.fetches?.['/index.json']?.tries === 2 && b.fetches['/index.json'].errors.length === 1 && b.fetches['/iframe.html']?.tries === 1, JSON.stringify(b)); }
    { const x = await serve((c) => c.destroy()); let b; try { b = await servedBuild(sideOf(x.port)); } finally { stop(x); }
      check('served-retry', 'a server that always drops: the build is not read (refused as before), every try and its reason recorded', !buildOk(b) && /^error /.test(b.served['/index.json']) && b.fetches?.['/index.json']?.tries === 3 && b.fetches['/index.json'].errors.length === 3, JSON.stringify(b)); }
    { const x = await serve(() => {}, 'other bytes'); let b; try { b = await servedBuild(sideOf(x.port)); } finally { stop(x); }
      check('served-retry', 'an answer with other bytes is never retried: differs, one request per path', !buildOk(b) && b.served['/index.json'] === 'differs (HTTP 200)' && x.req.length === 2 && b.fetches?.['/index.json']?.tries === 1, JSON.stringify({ b, req: x.req })); }
    // the stale connection itself: static-serve's 5 s keep-alive, the server in its own process, a synchronous 6 s pause
    { const child = spawn(process.execPath, ['-e', `const http=require('node:http'),fs=require('node:fs'),p=require('node:path');const s=http.createServer((q,r)=>r.end(fs.readFileSync(p.join(${JSON.stringify(dir)},q.url.slice(1)))));s.keepAliveTimeout=5000;s.listen(0,'127.0.0.1',()=>console.log(s.address().port));`], { stdio: ['ignore', 'pipe', 'inherit'] });
      const rounds = [];
      try {
        const port = await new Promise((res, rej) => { child.stdout.once('data', (d) => res(Number(String(d).trim()))); child.once('exit', () => rej(new Error('server exited'))); });
        for (let i = 0; i < 3; i++) { await servedBuild(sideOf(port)); const t = Date.now(); while (Date.now() - t < 6000) { /* synchronous, like the candidate's flags */ } rounds.push(await servedBuild(sideOf(port))); await new Promise((res) => setTimeout(res, 300)); }
      } finally { child.kill(); }
      check('served-retry', 'a connection the server closed during a synchronous 6 s pause (keep-alive 5 s, 3 rounds): every build read matches the tree', rounds.length === 3 && rounds.every(buildOk), JSON.stringify(rounds.map((r) => ({ served: r.served, fetches: r.fetches })))); 
      log(`served-retry: stale-connection rounds: ${rounds.map((r) => JSON.stringify(r.fetches ?? r.served)).join(' | ')}`); } }
  // ── own host and port under another scheme (rc-webapp trial: https://127.0.0.1:6021 → :6022 on identical builds) ──
  { const has = typeof ownRelative === 'function' && typeof externalKey === 'function';
    const ctlO = 'http://127.0.0.1:6021', candO = 'http://127.0.0.1:6022';
    check('own-origin', 'requests.external: https:// on the side\'s own host and port is one marker on both sides, whatever the port', has && externalKey(new URL('https://127.0.0.1:6021/'), ctlO) === 'https://<own>' && externalKey(new URL('https://127.0.0.1:6022/'), candO) === 'https://<own>');
    check('own-origin', 'failed, classified, ignored and swallowed strings: the own host and port under another scheme are marked, equal on both sides', has && ownRelative('https://127.0.0.1:6021/app/api/x?a=1', ctlO) === 'https://<own>/app/api/x?a=1' && ownRelative('https://127.0.0.1:6022/app/api/x?a=1', candO) === ownRelative('https://127.0.0.1:6021/app/api/x?a=1', ctlO) && ownRelative('wss://127.0.0.1:6021/s', ctlO) === 'wss://<own>/s');
    check('own-origin', 'page error signatures: a non-http URL on the own host and port is marked (http(s) URLs were already reduced to their path)', has && ownRelative(normaliseText('WebSocket wss://127.0.0.1:6022/s failed'), candO) === ownRelative(normaliseText('WebSocket wss://127.0.0.1:6021/s failed'), ctlO));
    check('own-origin', 'unchanged: same-origin URLs keep path and query, other hosts and other ports keep their origin', has && ownRelative('http://127.0.0.1:6021/a?b=1', ctlO) === '/a?b=1' && externalKey(new URL('https://127.0.0.1:6022/'), ctlO) === 'https://127.0.0.1:6022' && externalKey(new URL('https://cdn.example.com/'), ctlO) === 'https://cdn.example.com' && ownRelative('https://127.0.0.1:60210/x', ctlO) === 'https://127.0.0.1:60210/x');
    const xrec = (ext) => ({ img: base, requests: { failed: [], external: ext, fonts: [] } }); const xIds = ['a@S1', 'b@S1'];
    const Cx = ctlRun({ p1: Object.fromEntries(xIds.map((id) => [id, xrec(['https://<own>'])])), p2: Object.fromEntries(xIds.map((id) => [id, xrec(['https://<own>'])])) }); const Fx = freezeTo(Cx);
    const rx = cmp(Cx, Fx.out, [candRun(Cx, Fx.out, { p: Object.fromEntries(xIds.map((id) => [id, xrec(['https://<own>'])])) }).dir]);
    check('own-origin', 'the marker on both sides compares equal (same-bytes)', rx.ok && statusOf(rx, 'a@S1') === 'same-bytes', failing(rx));
    const gone = { 'a@S1': xrec([]), 'b@S1': xrec(['https://<own>']) };
    const rg = cmp(Cx, Fx.out, [candRun(Cx, Fx.out, { p: gone, attK: () => gone, attC: () => Object.fromEntries(xIds.map((id) => [id, xrec(['https://<own>'])])) }).dir]);
    check('own-origin', 'the fact stays identity: a page that stops asking its own host under https fails', !rg.ok && statusOf(rg, 'a@S1') !== 'same-bytes', failing(rg)); }
  // ── point SW: responses made by a service worker (MSW stories under --base-url) ──
  { const tm = { 'index.html': sha256('i'), 'mockServiceWorker.js': sha256('sw'), 'app/x.json': sha256('x') };
    const fakeResp = (fromSW, headers = {}) => ({ fromServiceWorker: () => fromSW, headers: () => headers, allHeaders: async () => headers });
    const cls = (pn, body, resp) => servedClass(tm, pn, sha256(body), resp.fromServiceWorker());
    check('2d.SW', 'a tree file with its bytes is bound by bytes, whoever made the response', cls('/app/x.json', 'x', fakeResp(false)) === 'tree' && cls('/app/x.json', 'x', fakeResp(true)) === 'tree');
    check('2d.SW', 'a non-tree path the browser reports as made by a service worker is class worker', cls('/app/api/account', '{}', fakeResp(true)) === 'worker');
    check('2d.SW', 'refused: a same-origin 200 that is neither a tree file nor made by a worker', cls('/app/api/account', '{}', fakeResp(false)) === null);
    check('2d.SW', 'refused: a response that only claims to be from a worker (headers, or a truthy non-boolean signal)', cls('/app/api/account', '{}', fakeResp(false, { 'x-msw-intention': 'mocked', 'service-worker': 'script', 'x-from-service-worker': 'true' })) === null && servedClass(tm, '/app/api/account', sha256('{}'), 'true') === null && servedClass(tm, '/app/api/account', sha256('{}'), 1) === null);
    check('2d.SW', 'refused: a worker never stands in for a tree file (a tree path with other bytes, made by a worker)', cls('/app/x.json', 'other', fakeResp(true)) === null);
    const side = { baseUrl: 'http://127.0.0.1:6007', treeMap: tm };
    check('2d.SW', 'a registered worker whose served script is the tree file is bound', (await workerProblems({ ...side }, ['http://127.0.0.1:6007/mockServiceWorker.js'], async () => Buffer.from('sw'))).length === 0);
    check('2d.SW', 'refused: a worker script whose served bytes are not the tree\'s', /not the tree's bytes/.test((await workerProblems({ ...side }, ['http://127.0.0.1:6007/mockServiceWorker.js'], async () => Buffer.from('sw-edited'))).join()));
    check('2d.SW', 'refused: a worker script that is no tree file, or of another origin', /not a tree file/.test((await workerProblems({ ...side }, ['http://127.0.0.1:6007/other-sw.js'], async () => Buffer.from('sw'))).join()) && /not the served origin/.test((await workerProblems({ ...side }, ['http://evil.test/mockServiceWorker.js'], async () => Buffer.from('sw'))).join()));
    const plain = { requests: { failed: [], external: [], fonts: [] } };
    check('2d.SW', 'nothing changes for a capture without a worker: its compared identity has no worker key', !Object.keys(comparedIdentity(plain)).some((k) => k.startsWith('/requests/worker')) && ![...EXEMPTABLE_KEYS].some((k) => k.startsWith('/requests/worker')));
    const wrec = (w) => ({ img: base, requests: { failed: [], external: [], fonts: [], ...(w ? { worker: w } : {}) } });
    const swIds = ['a@S1', 'b@S1'];
    const Csw = ctlRun({ p1: Object.fromEntries(swIds.map((id) => [id, wrec(['GET /app/api/account'])])), p2: Object.fromEntries(swIds.map((id) => [id, wrec(['GET /app/api/account'])])) });
    const Fsw = freezeTo(Csw);
    const kSame = candRun(Csw, Fsw.out, { p: Object.fromEntries(swIds.map((id) => [id, wrec(['GET /app/api/account'])])) });
    const rSame = cmp(Csw, Fsw.out, [kSame.dir]);
    check('2d.SW', 'the same worker-made paths on both sides compare equal', rSame.ok, failing(rSame));
    const kMoved = candRun(Csw, Fsw.out, { p: { 'a@S1': wrec(null), 'b@S1': wrec(['GET /app/api/account']) }, attK: () => ({ 'a@S1': wrec(null), 'b@S1': wrec(['GET /app/api/account']) }), attC: () => Object.fromEntries(swIds.map((id) => [id, wrec(['GET /app/api/account'])])) });
    const rMoved = cmp(Csw, Fsw.out, [kMoved.dir]);
    check('2d.SW', 'a path worker-made on the control and not on the candidate is a difference (identity), never a match', !rMoved.ok && statusOf(rMoved, 'a@S1') === 'identity-mismatch' && rMoved.rows.find((r) => r.id === 'a@S1').notes.some((n) => /requests\/worker/.test(n)), failing(rMoved)); }
  parseArgs(['selftest']);
  check('2b.12', 'exact masks round-trip', (() => { const m = new Uint8Array(32 * 16); m[5] = m[6] = m[40] = 1; const r = maskToRuns(m, 32); const back = runsToMask(r, 32, 16); return r.length === 2 && back.every((x, i) => x === m[i]); })());
  check('F9b', 'the shot mode and viewport are identity: a difference fails and can never be exempted', ![...EXEMPTABLE_KEYS].some((k) => k.startsWith('/identity/shot')) && (() => { const a = comparedIdentity({ identity: { shot: { mode: 'viewport-once', viewport: { width: 1280, height: 832 } } } }), b = comparedIdentity({ identity: { shot: { mode: 'full-page', viewport: { width: 1280, height: 800 } } } }); return a['/identity/shot/mode'] !== b['/identity/shot/mode']; })());
  check('F9b', 'the shot mode is full-page or viewport-once', throwsLike(() => loadList(listOf([{ id: 's', story: 's', shot: 'whatever' }])), /shot is full-page or viewport-once/));
  check('2b.8', 'single-colour detection', uniformColor(white)?.color.join() === '255,255,255,255' && uniformColor(base) === null);
  const failed = results.filter((r) => !r.ok);
  for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  [${pad(r.finding, 5)}] ${r.name}${r.ok || !r.detail ? '' : `  (${r.detail})`}`);
  console.log(`\nselftest: ${results.length - failed.length} of ${results.length} cases pass (work dir ${root})`);
  return failed.length === 0 ? 0 : 1;
}

// ───────────────────────────── main ─────────────────────────────
function isMainCheck(argv1) { try { return fs.realpathSync(argv1) === fs.realpathSync(TOOL_FILE); } catch { return false; } }
if (process.argv[1] && isMainCheck(process.argv[1])) {
  let code;
  try {
    parseArgs(process.argv.slice(2));
    code = await ({ receipt: receiptCmd, capture: captureCmd, remeasure: remeasureCmd, merge: mergeCmd, blanks: blanksCmd, freeze: freezeCmd, compare: compareCmd, verify: verifyCmd, selftest })[mode]();
  } catch (e) {
    if (e instanceof UsageError) { console.error(`pixel-sweep: ${e.message}`); code = 2; }
    else if (e instanceof EvidenceError) { console.error(`pixel-sweep: evidence refused: ${e.message}`); code = 1; }
    else { console.error(`pixel-sweep: ${e.stack ?? e}`); code = 1; }
  }
  process.exit(code);
}
