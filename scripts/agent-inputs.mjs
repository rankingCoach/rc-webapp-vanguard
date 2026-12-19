/**
 * What the shipped agent surface was generated from, so a gate can prove the docs belong to the code they ship with.
 *
 * - staleBuildProblem(): the generator refuses to run when a build fact it needs is missing (the declarations, a
 *   `types` target of package.json `exports`, a stylesheet `exports` names) or older than a source file the build
 *   makes it from (src/ outside stories and tests, package.json). mtime-based: a checkout that rewrites the build
 *   with older timestamps, or a source edit undone to the same content, is not seen.
 * - inputsRecord(): the fingerprint the generator writes to docs/INPUTS_FILE. Parts that ship (version, exports,
 *   declarations, stylesheets) are hashed from the package root; parts that do not ship (the generator's modules,
 *   src/ including stories and exports-meta, without tests) from the repository.
 * - The package gate (scripts/check-package-contents.mjs) recomputes every part, the shipped ones from the archive and
 *   the others from the checkout it runs in, and fails on any difference.
 *
 * Not covered: inputs outside these parts (node_modules: typescript5, @types/react used by the example check, MUI
 * types; the Node version; .vanguardrc), and a gate run in a checkout other than the one the archive was built from
 * reports that checkout's difference, which is the point, but cannot tell which side is wrong.
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const INPUTS_FILE = 'agent-surface.inputs.json';
export const INPUTS_FORMAT = 1;

/** The generator's modules (repository paths): every module scripts/generate-agent-docs.mjs loads from scripts/. */
export const GENERATOR_MODULES = [
  'scripts/agent-collisions.mjs',
  'scripts/agent-examples.mjs',
  'scripts/agent-host-facts.mjs',
  'scripts/agent-inputs.mjs',
  'scripts/agent-knobs.mjs',
  'scripts/agent-mcp-data.mjs',
  'scripts/agent-skill.mjs',
  'scripts/agent-surface.mjs',
  'scripts/agent-theme.mjs',
  'scripts/agent-typecheck.mjs',
  'scripts/generate-agent-docs.mjs',
  'scripts/generate-exports-props.js',
  'scripts/layer-css.mjs',
  // the server-render facts of the skill and the pages (agent-host-facts.mjs runs the probe)
  'scripts/ssr-probe.mjs',
  'scripts/build-subpaths.mjs',
  'scripts/vanguard-mcp.mjs',
];

const sha = (data) => createHash('sha256').update(data).digest('hex');
const posix = (p) => p.split(path.sep).join('/');
const byName = (a, b) => a.localeCompare(b, 'en');

const walk = (dir, keep) => {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((d) => d.isFile())
    .map((d) => path.join(d.parentPath, d.name))
    .filter(keep)
    .sort(byName);
};

/** sha256 over [relative path, sha256 of content] of `files` (absolute), relative to `base`. */
export const hashFiles = (base, files) => {
  const h = createHash('sha256');
  for (const f of [...files].sort(byName)) h.update(JSON.stringify([posix(path.relative(base, f)), sha(fs.readFileSync(f))]));
  return h.digest('hex');
};

const readPkg = (pkgRoot) => JSON.parse(fs.readFileSync(path.join(pkgRoot, 'package.json'), 'utf8'));

/** Stylesheet targets of package.json `exports` (string entries ending in .css). */
const sheetTargets = (pkg) =>
  Object.values(pkg.exports ?? {})
    .filter((v) => typeof v === 'string' && v.endsWith('.css'))
    .sort(byName);

// What package.json `files` leaves out of the archive (`!**/*.{spec,test,story,stories}.*`, `!**/_spec-*.*`).
const NOT_PACKED = /\.(?:spec|test|story|stories)\.[^/\\]*$|[/\\]_spec-[^/\\]*$/;
const declarationFiles = (pkgRoot) => [
  ...walk(path.join(pkgRoot, 'dist', 'types'), (f) => f.endsWith('.d.ts') && !NOT_PACKED.test(f)),
  ...walk(path.join(pkgRoot, 'dist', 'subpaths'), (f) => f.endsWith('.d.ts') && !NOT_PACKED.test(f)),
];

/** The parts that ship, hashed from a package root (a checkout or an extracted archive's package/). */
export const shippedParts = (pkgRoot) => {
  const pkg = readPkg(pkgRoot);
  return {
    version: pkg.version,
    exports: sha(JSON.stringify(pkg.exports ?? null)),
    declarations: hashFiles(pkgRoot, declarationFiles(pkgRoot)),
    stylesheets: hashFiles(pkgRoot, sheetTargets(pkg).map((t) => path.join(pkgRoot, t)).filter((f) => fs.existsSync(f))),
  };
};

/** The parts that do not ship, hashed from the repository. */
export const sourceParts = (root = ROOT) => ({
  generator: hashFiles(root, GENERATOR_MODULES.map((m) => path.join(root, m)).filter((f) => fs.existsSync(f))),
  // src/ with its stories and exports-meta (they feed the examples and summaries); tests do not feed the docs.
  sources: hashFiles(root, walk(path.join(root, 'src'), (f) => !/\.(?:spec|test)\.[^/\\]*$|[/\\]_spec-[^/\\]*$/.test(f))),
});

export const inputsRecord = ({ root = ROOT, pkgRoot = root } = {}) => ({ format: INPUTS_FORMAT, ...shippedParts(pkgRoot), ...sourceParts(root) });

/** Names of the parts that differ between a recorded fingerprint and a recomputed one. */
export const differingParts = (recorded, actual) =>
  [...new Set([...Object.keys(recorded ?? {}), ...Object.keys(actual)])].filter((k) => JSON.stringify(recorded?.[k]) !== JSON.stringify(actual[k])).sort(byName);

const SOURCE_SKIP = /\.(spec|test|stories|story)\.[^/]+$|[\\/]stories[\\/]|[\\/]exports-meta[\\/]/;

/**
 * Why the build facts in `pkgRoot` cannot be used, or null: a missing declaration entry, `types` target or stylesheet,
 * or a fact older than the newest source the build makes it from.
 */
export const staleBuildProblem = ({ root = ROOT, pkgRoot = root } = {}) => {
  const pkg = readPkg(pkgRoot);
  const facts = [path.join(pkgRoot, 'dist', 'types', 'index.d.ts')];
  for (const v of Object.values(pkg.exports ?? {})) if (v && typeof v === 'object' && v.types) facts.push(path.join(pkgRoot, v.types));
  for (const t of sheetTargets(pkg)) facts.push(path.join(pkgRoot, t));
  const missing = [...new Set(facts)].filter((f) => !fs.existsSync(f));
  if (missing.length)
    return `${missing.length} build fact(s) missing (${missing.slice(0, 3).map((f) => posix(path.relative(pkgRoot, f))).join(', ')}${missing.length > 3 ? ', …' : ''}): build the library first (pnpm run build-lib).`;
  if (pkgRoot !== root) return null; // an extracted package has no sources to compare with
  const oldest = facts.reduce((m, f) => Math.min(m, fs.statSync(f).mtimeMs), Infinity);
  let newest = { mtime: 0, file: null };
  for (const f of walk(path.join(root, 'src'), (x) => !SOURCE_SKIP.test(x))) {
    const m = fs.statSync(f).mtimeMs;
    if (m > newest.mtime) newest = { mtime: m, file: f };
  }
  if (newest.mtime > oldest)
    return `the build is older than its sources (${posix(path.relative(root, newest.file))} changed after the build): rebuild the library (pnpm run build-lib).`;
  return null;
};
