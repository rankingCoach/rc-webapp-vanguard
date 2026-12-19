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
 * It never removes a directory and never touches a file it did not write: beside the copied files it keeps a manifest
 * (MANIFEST_FILE) of what it wrote, and a later run removes only files that manifest lists and this package no longer
 * ships. It refuses (exit 1) when a destination resolves outside the host root (e.g. a symlinked `.claude` or
 * `skills` ancestor) or when a file it would write is a symbolic link.
 */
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
    .map((d) => path.relative(dir, path.join(d.parentPath, d.name)))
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

/** Files a previous run recorded in `dir` (relative, inside `dir`); [] without a readable manifest. */
const recordedFiles = (dir) => {
  try {
    const m = JSON.parse(fs.readFileSync(path.join(dir, MANIFEST_FILE), 'utf8'));
    return (Array.isArray(m.files) ? m.files : []).filter((f) => typeof f === 'string' && f && !path.isAbsolute(f) && inside(dir, path.join(dir, f)) && f !== MANIFEST_FILE);
  } catch {
    return [];
  }
};

/** Copies the skill; returns { targets: [{ dir, files, removed }], lines, warning? }. */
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
    const removed = recordedFiles(dir).filter((f) => !files.includes(f) && fs.existsSync(path.join(dir, f)) && !isLink(path.join(dir, f)));
    if (!dryRun) {
      for (const f of files) {
        fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
        fs.copyFileSync(path.join(skillDir, f), path.join(dir, f));
      }
      for (const f of removed) fs.rmSync(path.join(dir, f), { force: true });
      const manifest = { generatedBy: 'vanguard link-skills', package: '@rankingcoach/vanguard', version: pkgVersion, files };
      fs.writeFileSync(path.join(dir, MANIFEST_FILE), `${JSON.stringify(manifest, null, 2)}\n`);
    }
    targets.push({ dir: path.relative(root, dir) || '.', files, removed });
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

export const main = (argv = []) => {
  const i = argv.indexOf('--dir');
  const hostRoot = i >= 0 && argv[i + 1] ? argv[i + 1] : process.cwd();
  const dryRun = argv.includes('--dry-run');
  try {
    const { targets, lines, warning } = linkSkills({ hostRoot, dryRun });
    if (warning) console.error(`vanguard link-skills: note: ${warning}`);
    for (const t of targets) {
      console.log(`${dryRun ? 'would copy' : 'copied'} ${t.files.length} file(s) to ${t.dir}/: ${t.files.join(', ')}`);
      if (t.removed.length) console.log(`${dryRun ? 'would remove' : 'removed'} ${t.removed.length} file(s) an earlier run wrote and this version no longer ships: ${t.removed.join(', ')}`);
    }
    console.log('\nAdd to AGENTS.md (or CLAUDE.md):\n');
    console.log(lines.join('\n'));
  } catch (e) {
    console.error(`vanguard link-skills: ${e.message}`);
    process.exitCode = 1;
  }
};

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main(process.argv.slice(2));
