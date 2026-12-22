// Shared helpers of the self-tests in this folder. A self-test needs no build and no network: it writes small fixtures
// into a fresh temporary directory, runs a tool on them as a child process and checks its exit status and message.
// Each self-test exits 0 only when every expectation holds (review m0-part1: every false green it reproduces is
// reported now), and prints one line per expectation.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const TOOLS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const REPO = path.resolve(TOOLS, '../../..');
export const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');
export const sha256File = (f) => sha256(readFileSync(f));

export function scratch(name) {
  const dir = mkdtempSync(path.join(os.tmpdir(), `vg-selftest-${name}-`));
  process.on('exit', () => { if (!process.env.KEEP_SELFTEST) rmSync(dir, { recursive: true, force: true }); });
  return dir;
}

/** Runs `node <tools>/<tool> ...args`; returns { status, out } with stdout and stderr together. */
export function runTool(tool, args, opts = {}) {
  const r = spawnSync(process.execPath, [path.join(TOOLS, tool), ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, cwd: opts.cwd ?? REPO, env: { ...process.env, ...opts.env } });
  return { status: r.status, out: `${r.stdout ?? ''}${r.stderr ?? ''}` };
}

export function writeJson(file, data) {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
  return file;
}

/** A .tgz with `package/<path>` entries, made by the system tar. files: { 'dist/vanguard.css': 'a{}' } */
export function makeArchive(file, files) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'vg-selftest-tgz-'));
  for (const [rel, content] of Object.entries(files)) {
    const p = path.join(dir, 'package', rel);
    mkdirSync(path.dirname(p), { recursive: true });
    writeFileSync(p, content);
  }
  const r = spawnSync('tar', ['czf', path.resolve(file), '-C', dir, 'package'], { encoding: 'utf8', env: { ...process.env, COPYFILE_DISABLE: '1' } });
  rmSync(dir, { recursive: true, force: true });
  if (r.status !== 0) throw new Error(`tar failed: ${r.stderr}`);
  return file;
}

const results = [];
/** Records one expectation. `run` is a runTool result; `status` the wanted exit status; `pattern` must occur in the output. */
export function expect(name, run, status, pattern) {
  const okStatus = Array.isArray(status) ? status.includes(run.status) : run.status === status;
  const okText = !pattern || (pattern instanceof RegExp ? pattern.test(run.out) : run.out.includes(pattern));
  const ok = okStatus && okText;
  results.push({ name, ok });
  console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name}${ok ? '' : `\n      wanted exit ${status}${pattern ? ` and ${pattern}` : ''}, got exit ${run.status}:\n      ${run.out.trim().split('\n').slice(-8).join('\n      ')}`}`);
}
export function expectTrue(name, cond, detail = '') {
  results.push({ name, ok: Boolean(cond) });
  console.log(`${cond ? 'ok  ' : 'FAIL'}  ${name}${cond ? '' : `: ${detail}`}`);
}
export function finish(tool) {
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${tool} self-test: ${results.length - failed.length} of ${results.length} expectations hold`);
  process.exit(failed.length ? 1 : 0);
}
