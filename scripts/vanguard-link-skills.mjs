/**
 * `vanguard link-skills`: copies the skill shipped in this package (skills/vanguard/, a build output of
 * scripts/generate-agent-docs.mjs for this version, not tracked in the repository) into a host repository, so its agents load it, and prints the lines
 * for the host's AGENTS.md / CLAUDE.md.
 *
 *   <host>/.claude/skills/vanguard/     always
 *   <host>/.agents/skills/vanguard/     when <host>/.agents/ exists
 *
 * Usage: vanguard link-skills [--dir <host root>] [--dry-run]     (default host root: the current directory)
 * Run it again after upgrading the package: it replaces the copied files.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SKILL_DIR = path.join(PACKAGE_ROOT, 'skills', 'vanguard');

const filesOf = (dir) =>
  fs
    .readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((d) => d.isFile())
    .map((d) => path.relative(dir, path.join(d.parentPath, d.name)))
    .sort();

/** Copies the skill; returns { targets: [{ dir, files }], lines }. */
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
  const targets = [];
  for (const dir of dirs) {
    if (!dryRun) {
      fs.rmSync(dir, { recursive: true, force: true });
      for (const f of files) {
        fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
        fs.copyFileSync(path.join(skillDir, f), path.join(dir, f));
      }
    }
    targets.push({ dir: path.relative(root, dir) || '.', files });
  }
  // The host's own node_modules path when it leads here (pnpm links it into its store), else the real location.
  const linked = path.join(root, 'node_modules', '@rankingcoach', 'vanguard');
  const viaLink = fs.existsSync(linked) && fs.realpathSync(linked) === fs.realpathSync(PACKAGE_ROOT);
  const pkgDir = path.relative(root, viaLink ? linked : PACKAGE_ROOT).split(path.sep).join('/');
  const lines = [
    '## Vanguard (UI components)',
    '',
    `- UI is built with @rankingcoach/vanguard. Before writing or changing UI, read the skill \`${targets[0].dir}/SKILL.md\` (copied from the installed package by \`vanguard link-skills\`; run it again after an upgrade).`,
    `- Component reference for the installed version: \`${pkgDir}/docs/llms.txt\` and \`${pkgDir}/docs/components/<Name>.md\`.`,
    `- MCP server with the same data: \`node ${pkgDir}/scripts/vanguard-cli.js mcp\` (stdio).`,
  ];
  return { targets, lines };
};

export const main = (argv = []) => {
  const i = argv.indexOf('--dir');
  const hostRoot = i >= 0 && argv[i + 1] ? argv[i + 1] : process.cwd();
  const dryRun = argv.includes('--dry-run');
  try {
    const { targets, lines } = linkSkills({ hostRoot, dryRun });
    for (const t of targets) console.log(`${dryRun ? 'would copy' : 'copied'} ${t.files.length} file(s) to ${t.dir}/: ${t.files.join(', ')}`);
    console.log('\nAdd to AGENTS.md (or CLAUDE.md):\n');
    console.log(lines.join('\n'));
  } catch (e) {
    console.error(`vanguard link-skills: ${e.message}`);
    process.exitCode = 1;
  }
};

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main(process.argv.slice(2));
