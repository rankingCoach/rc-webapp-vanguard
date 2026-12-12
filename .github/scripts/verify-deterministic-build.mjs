// Builds the package (lib + WordPress) several times from the same tree and fails if any emitted file differs, so a
// release build can be compared byte for byte with a verified one. Opt-in: each run is a full `npm run build`.
//   node .github/scripts/verify-deterministic-build.mjs [--runs N]   (default 2; `npm run verify:deterministic-build`)
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const bundles = ['dist', 'dist-wordpress'];

/** sha256 of every file under dist/ and dist-wordpress/ of `dir`, keyed by relative path, sorted. */
export function hashBuild(dir) {
  const hashes = new Map();
  const walk = (relative) => {
    const absolute = path.join(dir, relative);
    for (const entry of fs.readdirSync(absolute, { withFileTypes: true })) {
      const file = path.posix.join(relative, entry.name);
      if (entry.isDirectory()) walk(file);
      else if (entry.isFile()) hashes.set(file, createHash('sha256').update(fs.readFileSync(path.join(dir, file))).digest('hex'));
    }
  };
  for (const bundle of bundles) if (fs.existsSync(path.join(dir, bundle))) walk(bundle);
  return new Map([...hashes].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}

/** Files whose content differs, files only in `first` (missing) and files only in `second` (added). */
export function compareBuilds(first, second) {
  const differing = [];
  const missing = [];
  for (const [file, hash] of first) {
    if (!second.has(file)) missing.push(file);
    else if (second.get(file) !== hash) differing.push(file);
  }
  const added = [...second.keys()].filter((file) => !first.has(file));
  return { differing, missing, added };
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const flag = process.argv.indexOf('--runs');
  const runs = flag === -1 ? 2 : Number(process.argv[flag + 1]);
  if (!Number.isInteger(runs) || runs < 2) throw new Error('--runs must be an integer of at least 2');
  let reference;
  let drifted = false;
  for (let run = 1; run <= runs; run++) {
    const started = Date.now();
    execFileSync('npm', ['run', 'build'], { cwd: root, stdio: ['ignore', 'ignore', 'inherit'] });
    const hashes = hashBuild(root);
    const seconds = ((Date.now() - started) / 1000).toFixed(1);
    if (!reference) {
      reference = hashes;
      console.log(`build ${run}/${runs}: ${hashes.size} files in ${seconds}s (reference)`);
      continue;
    }
    const { differing, missing, added } = compareBuilds(reference, hashes);
    const count = differing.length + missing.length + added.length;
    console.log(`build ${run}/${runs}: ${hashes.size} files in ${seconds}s, ${count} differ from build 1`);
    for (const file of [...differing, ...missing.map((f) => `${f} (missing)`), ...added.map((f) => `${f} (added)`)].slice(0, 20)) {
      console.log(`  ${file}`);
    }
    if (count) drifted = true;
  }
  if (drifted) {
    console.error('verify:deterministic-build: the build is not byte-deterministic');
    process.exit(1);
  }
  console.log(`verify:deterministic-build: ${runs} builds byte-identical`);
}
