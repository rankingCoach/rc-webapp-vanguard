/**
 * `vanguard link-skills`: copies the skill shipped in this package (skills/vanguard/, a build output of
 * scripts/generate-agent-docs.mjs for this version, not tracked in the repository) into a host repository, so its agents load it, and prints the lines
 * for the host's AGENTS.md / CLAUDE.md.
 *
 *   <host>/.claude/skills/vanguard/     always
 *   <host>/.agents/skills/vanguard/     when <host>/.agents/ exists
 *
 * Usage: vanguard link-skills [--dir <host root>] [--dry-run]     (default host root: the current directory)
 * Run it again after upgrading the package: it overwrites the skill's files.
 *
 * It writes the files the skill ships and its manifest (MANIFEST_FILE), each as a new file put in place of one of the
 * same name: it never writes through what is there, so a hard link elsewhere keeps its content. A file of the same
 * name that no earlier run recorded is replaced too, and named in the output. It never removes a directory, and it
 * removes only files that the manifest of an earlier run lists and this package no longer ships. It refuses (exit 1)
 * when a destination resolves outside the host root (e.g. a symlinked `.claude` or `skills` ancestor) or when a file
 * it would write is a symbolic link.
 */
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SKILL_DIR = path.join(PACKAGE_ROOT, 'skills', 'vanguard');

export const MANIFEST_FILE = '.vanguard-link-skills.json';

const filesOf = (dir) =>
  fs
    .readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((d) => d.isFile())
    // `parentPath` exists from Node 20.12 / 18.20; older releases that list recursively name it `path`
    .map((d) => path.relative(dir, path.join(d.parentPath ?? d.path, d.name)))
    .filter((f) => f !== MANIFEST_FILE)
    .sort((a, b) => a.localeCompare(b, 'en'));

const inside = (parent, child) => {
  const rel = path.relative(parent, child);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
};

/** The real path `p` would have: the real path of its nearest existing ancestor plus the rest. */
const realTarget = (p) => {
  let existing = p;
  const rest = [];
  while (!fs.existsSync(existing)) {
    rest.unshift(path.basename(existing));
    existing = path.dirname(existing);
  }
  return path.join(fs.realpathSync(existing), ...rest);
};

const isLink = (p) => {
  try {
    return fs.lstatSync(p).isSymbolicLink();
  } catch {
    return false;
  }
};

/** A manifest path as this machine writes it: either separator read, `./` and doubled separators gone. */
const nativePath = (f) => path.normalize(f.split(/[\\/]/).join(path.sep));
const posixPath = (f) => f.split(path.sep).join('/');
/** One name for the paths a file system may hold as the same file (case, Unicode form). */
const sameName = (f) => f.normalize('NFC').toLowerCase();

/** Files a previous run recorded in `dir` (relative, normalised, inside `dir`); [] without a readable manifest. */
const recordedFiles = (dir) => {
  try {
    const m = JSON.parse(fs.readFileSync(path.join(dir, MANIFEST_FILE), 'utf8'));
    const files = (Array.isArray(m.files) ? m.files : [])
      .filter((f) => typeof f === 'string' && f && !path.isAbsolute(f) && !path.win32.isAbsolute(f))
      .map(nativePath)
      .filter((f) => f !== '.' && inside(dir, path.join(dir, f)) && f !== MANIFEST_FILE);
    return [...new Set(files)];
  } catch {
    return [];
  }
};

/** Puts a new file in `target`'s place: written beside it, then renamed, never written through what is there. */
const putFile = (target, write) => {
  const fresh = `${target}.${randomBytes(6).toString('hex')}.tmp`;
  try {
    write(fresh);
    fs.renameSync(fresh, target);
  } catch (e) {
    fs.rmSync(fresh, { force: true });
    throw e;
  }
};

const sameContent = (a, b) => {
  try {
    return fs.readFileSync(a).equals(fs.readFileSync(b));
  } catch {
    return false;
  }
};

/**
 * Copies the skill; returns { targets: [{ dir, files, removed, replaced }], lines, warning? }. `removed`: files an
 * earlier run recorded and the package no longer ships; `replaced`: files of the skill's names that were there with
 * other content and that no earlier run recorded (written by someone else).
 */
export const linkSkills = ({ hostRoot = process.cwd(), dryRun = false, skillDir = SKILL_DIR } = {}) => {
  if (!fs.existsSync(path.join(skillDir, 'SKILL.md'))) {
    // The skill is a build output (gitignored, shipped): a checkout of the repository has it only after a build.
    const checkout = fs.existsSync(path.join(skillDir, '..', '..', '.git'));
    throw new Error(
      checkout
        ? `${path.join(skillDir, 'SKILL.md')} does not exist: this is a checkout of the Vanguard repository that was not built, and the skill is a build output. Run \`pnpm run build-lib\` (or \`node scripts/generate-agent-docs.mjs\`) in ${path.resolve(skillDir, '..', '..')} first.`
        : `No skill in this package (${path.join(skillDir, 'SKILL.md')} is missing); reinstall @rankingcoach/vanguard.`,
    );
  }
  const root = path.resolve(hostRoot);
  if (!fs.existsSync(root)) throw new Error(`Host root ${root} does not exist`);
  const dirs = [path.join(root, '.claude', 'skills', 'vanguard')];
  if (fs.existsSync(path.join(root, '.agents'))) dirs.push(path.join(root, '.agents', 'skills', 'vanguard'));
  const files = filesOf(skillDir);
  const realRoot = fs.realpathSync(root);
  // Check every destination before writing anything.
  for (const dir of dirs) {
    const real = realTarget(dir);
    if (!inside(realRoot, real)) {
      throw new Error(`${path.relative(root, dir)} resolves to ${real}, outside the host root ${realRoot} (a symbolic link on the way?). Nothing was written; point --dir at the repository that owns that directory, or replace the link.`);
    }
    for (const f of [...files, MANIFEST_FILE]) {
      const target = path.join(dir, f);
      if (!inside(realRoot, realTarget(path.dirname(target)))) throw new Error(`${path.relative(root, path.dirname(target))} resolves outside the host root ${realRoot}. Nothing was written.`);
      if (isLink(target)) throw new Error(`${path.join(path.relative(root, dir), f)} is a symbolic link; refusing to write through it. Nothing was written.`);
    }
  }
  const targets = [];
  const pkgVersion = (() => {
    try {
      return JSON.parse(fs.readFileSync(path.join(PACKAGE_ROOT, 'package.json'), 'utf8')).version;
    } catch {
      return undefined;
    }
  })();
  for (const dir of dirs) {
    // A recorded file is removed only where it really is in this directory: not through a symbolic link on the way
    // (a linked sub-directory would lead to a file this command never wrote, possibly outside the host).
    const realDir = realTarget(dir);
    const recorded = recordedFiles(dir);
    // Never a file this run writes, however the manifest spells it (`./SKILL.md`, another case on a file system
    // that folds case): it would be removed right after it was copied.
    const written = new Set(files.map(sameName));
    const removed = recorded.filter(
      (f) => !written.has(sameName(f)) && fs.existsSync(path.join(dir, f)) && !isLink(path.join(dir, f)) && inside(realDir, realTarget(path.dirname(path.join(dir, f)))),
    );
    const known = new Set(recorded.map(sameName));
    const replaced = files.filter((f) => !known.has(sameName(f)) && fs.existsSync(path.join(dir, f)) && !sameContent(path.join(skillDir, f), path.join(dir, f)));
    if (!dryRun) {
      for (const f of files) {
        fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
        putFile(path.join(dir, f), (fresh) => fs.copyFileSync(path.join(skillDir, f), fresh, fs.constants.COPYFILE_EXCL));
      }
      for (const f of removed) fs.rmSync(path.join(dir, f), { force: true });
      const manifest = { generatedBy: 'vanguard link-skills', package: '@rankingcoach/vanguard', version: pkgVersion, files: files.map(posixPath) };
      putFile(path.join(dir, MANIFEST_FILE), (fresh) => fs.writeFileSync(fresh, `${JSON.stringify(manifest, null, 2)}\n`, { flag: 'wx' }));
    }
    targets.push({ dir: path.relative(root, dir) || '.', files, removed, replaced });
  }
  // The lines name the host's own node_modules path: the one its agents use once the package is installed there.
  // When the host has no such install leading to this package, say so instead of printing a path to this copy.
  const linked = path.join(root, 'node_modules', '@rankingcoach', 'vanguard');
  const viaLink = fs.existsSync(linked) && fs.realpathSync(linked) === fs.realpathSync(PACKAGE_ROOT);
  const pkgDir = 'node_modules/@rankingcoach/vanguard';
  const warning = viaLink
    ? null
    : fs.existsSync(linked)
      ? `${path.join(root, pkgDir)} is another copy of the package than the one this command ran from (${PACKAGE_ROOT}); the skill was copied from the latter.`
      : `${root} has no ${pkgDir}: install the package in the host so the paths below exist.`;
  const lines = [
    '## Vanguard (UI components)',
    '',
    `- UI is built with @rankingcoach/vanguard. Before writing or changing UI, read the skill \`${targets[0].dir}/SKILL.md\` (copied from the installed package by \`vanguard link-skills\`; run it again after an upgrade).`,
    `- Component reference for the installed version: \`${pkgDir}/docs/llms.txt\` and \`${pkgDir}/docs/components/<Name>.md\`.`,
    `- MCP server with the same data: \`node ${pkgDir}/scripts/vanguard-cli.js mcp\` (stdio).`,
  ];
  return { targets, lines, ...(warning ? { warning } : {}) };
};

const USAGE = 'Usage: vanguard link-skills [--dir <host root>] [--dry-run]     (default host root: the current directory)';

export const main = (argv = []) => {
  if (argv.includes('--help') || argv.includes('-h')) {
    console.log(USAGE);
    return;
  }
  // Nothing is written on an argument this command does not know (a mistyped --dry-run must not copy).
  let hostRoot = process.cwd();
  let dryRun = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--dry-run') dryRun = true;
    else if (a === '--dir' && argv[i + 1] && !argv[i + 1].startsWith('--')) hostRoot = argv[++i];
    else {
      console.error(`vanguard link-skills: ${a === '--dir' ? '--dir needs a directory' : `unknown argument ${a}`}\n${USAGE}`);
      process.exitCode = 1;
      return;
    }
  }
  try {
    const { targets, lines, warning } = linkSkills({ hostRoot, dryRun });
    if (warning) console.error(`vanguard link-skills: note: ${warning}`);
    for (const t of targets) {
      console.log(`${dryRun ? 'would copy' : 'copied'} ${t.files.length} file(s) to ${t.dir}/: ${t.files.join(', ')}`);
      if (t.removed.length) console.log(`${dryRun ? 'would remove' : 'removed'} ${t.removed.length} file(s) an earlier run wrote and this version no longer ships: ${t.removed.join(', ')}`);
      if (t.replaced.length) console.log(`${dryRun ? 'would replace' : 'replaced'} ${t.replaced.length} file(s) that were there with other content and that no earlier run of this command wrote: ${t.replaced.join(', ')}`);
    }
    console.log('\nAdd to AGENTS.md (or CLAUDE.md):\n');
    console.log(lines.join('\n'));
  } catch (e) {
    console.error(`vanguard link-skills: ${e.message}`);
    process.exitCode = 1;
  }
};

// Run directly (`node …/vanguard-link-skills.mjs`): real paths on both sides, since a package manager may link the package.
const runDirectly = () => {
  try {
    return Boolean(process.argv[1]) && fs.realpathSync(path.resolve(process.argv[1])) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
};
if (runDirectly()) main(process.argv.slice(2));
