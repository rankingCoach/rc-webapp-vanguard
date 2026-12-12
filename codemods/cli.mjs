#!/usr/bin/env node
/**
 * Vanguard 4.0 → 5.0 codemods.
 *
 *   node codemods/cli.mjs <codemod> <dir|file> [--write] [--json <file>] [--quiet]
 *     codemod: subpath-imports | controlled-props | mui-class-selectors
 *     --write                 apply the changes (default: dry run, reads only, writes nothing)
 *     --json <file>           also write the full report as JSON (outside the target tree)
 *     --quiet                 counts only, no per-site list
 *     --format <executable>   run a formatter on changed files after --write
 *     --format-arg=<arg>      pass an argument before the file paths, repeatable
 *     --package <name>        module name(s) that mean Vanguard, repeatable (default: vanguard, @rankingcoach/vanguard)
 *     --to <prefix>           subpath-imports: prefix of emitted imports (default @rankingcoach/vanguard)
 *     --vanguard <root>       subpath-imports: Vanguard tree for the export map (default: this package; its
 *                             src/ when present, else the shipped export-map.json)
 *     --only <Component>      controlled-props: limit to these components, repeatable
 *
 *   node codemods/cli.mjs export-map <vanguardRoot> [--out <file>]
 *     build step: writes the subpath export map as JSON (default codemods/export-map.json), read when src/ is absent
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createReport, DEFAULT_PACKAGE_NAMES, formatReport, guideAnchor, inertMocks, runOnFiles, ts, walk } from './lib/common.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));

const usage = (command) => {
  const common = '[--write] [--json <file>] [--quiet] [--format <executable> [--format-arg=<arg> …]]';
  const commands = {
    'subpath-imports': `<dir|file> ${common} [--package <name>] [--to <prefix>] [--vanguard <root>]`,
    'controlled-props': `<dir|file> ${common} [--package <name>] [--only <component>]`,
    'mui-class-selectors': `<dir|file> ${common}`,
    'export-map': '[<vanguardRoot>] [--out <file>]',
  };
  const args = Object.hasOwn(commands, command)
    ? `${command} ${commands[command]}`
    : `<${Object.keys(commands).join('|')}> [options]`;
  return `Usage: vanguard-codemod ${args} [--help]`;
};

const parseArgs = (argv) => {
  const opts = { _: [], package: [], only: [], formatArgs: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--write' || a === '--quiet' || a === '--help') {
      opts[a.slice(2)] = true;
    } else if (a.startsWith('--format-arg=')) {
      opts.formatArgs.push(a.slice('--format-arg='.length));
    } else if (['--json', '--to', '--vanguard', '--out', '--package', '--only', '--format'].includes(a)) {
      const value = argv[i + 1];
      if (value === undefined || value.startsWith('-')) {
        opts.error = `Missing value for ${a}`;
        break;
      }
      if (a === '--package' || a === '--only') opts[a.slice(2)].push(value);
      else opts[a.slice(2)] = value;
      i += 1;
    } else if (a.startsWith('-')) {
      opts.error = `Unknown option: ${a}`;
      break;
    } else {
      opts._.push(a);
    }
  }
  return opts;
};

export const main = async (argv) => {
  const opts = parseArgs(argv);
  const [codemod, target] = opts._;
  if (opts.error) {
    console.error(`${opts.error}\n${usage(codemod)}`);
    return 1;
  }
  if (opts.help) {
    console.log(usage(codemod));
    return 0;
  }
  if (opts.formatArgs.length && !opts.format) {
    console.error('--format-arg requires --format');
    return 1;
  }
  const root = target && path.resolve(target);
  const packageNames = opts.package.length ? opts.package : DEFAULT_PACKAGE_NAMES;
  let transform;
  let exts;
  if (codemod === 'export-map') {
    // build step: `node codemods/cli.mjs export-map <vanguardRoot> --out codemods/export-map.json`
    const { writeExportMap, DEFAULT_EXPORT_MAP_JSON } = await import('./subpath-imports/index.mjs');
    writeExportMap(path.resolve(target ?? path.join(here, '..')), opts.out ?? DEFAULT_EXPORT_MAP_JSON);
    return 0;
  }
  if (codemod === 'subpath-imports') {
    const { loadExportMap, createTransform } = await import('./subpath-imports/index.mjs');
    const exportMap = loadExportMap(path.resolve(opts.vanguard ?? path.join(here, '..')));
    transform = createTransform(exportMap, { packageNames, to: opts.to });
    exts = ['.ts', '.tsx', '.js', '.jsx', '.mts', '.mjs'];
  } else if (codemod === 'controlled-props') {
    const { createTransform } = await import('./controlled-props/index.mjs');
    const configDirectory = root && fs.existsSync(root) && (fs.statSync(root).isDirectory() ? root : path.dirname(root));
    const tsconfig = configDirectory ? ts.findConfigFile(configDirectory, ts.sys.fileExists) : undefined;
    transform = createTransform({ packageNames, only: opts.only.length ? opts.only : null, tsconfig });
    exts = ['.tsx', '.jsx'];
  } else if (codemod === 'mui-class-selectors') {
    const { createTransform } = await import('./mui-class-selectors/index.mjs');
    transform = createTransform();
    exts = ['.scss', '.css', '.sass', '.less', '.ts', '.tsx'];
  } else {
    console.error(usage());
    return 1;
  }
  if (!target || !fs.existsSync(target)) {
    console.error(`missing target: ${target ?? '(none)'}`);
    return 1;
  }
  const writtenFiles = [];
  const files = walk(root, exts);
  if (codemod === 'subpath-imports') {
    const { tsconfigFiles } = await import('./subpath-imports/ts-paths.mjs');
    files.push(...tsconfigFiles(root).filter((file) => !files.includes(file)));
  }
  const report = runOnFiles(files, transform, createReport(codemod), {
    write: Boolean(opts.write),
    onWrite: opts.format ? (file) => writtenFiles.push(file) : undefined,
  });
  console.log(`${opts.write ? 'WRITE' : 'DRY RUN (nothing written)'}`);
  console.log(formatReport(report, root, { list: !opts.quiet }));
  if (opts.json) {
    const { counts, files, filesChanged } = report;
    const withAnchor = (site) => ({ ...site, anchor: guideAnchor(codemod, site.reason) });
    const [skipped, flagged] = [report.skipped.map(withAnchor), report.flagged.map(withAnchor)];
    fs.writeFileSync(
      opts.json,
      JSON.stringify({ codemod, root, files, filesChanged, counts, skipped, flagged, inertMocks: inertMocks(report).map(withAnchor) }, null, 1),
    );
  }
  for (let start = 0; start < writtenFiles.length; start += 100) {
    const batch = writtenFiles.slice(start, start + 100);
    const result = spawnSync(opts.format, [...opts.formatArgs, ...batch], { stdio: 'inherit' });
    if (result.status !== 0) {
      const cause = result.error?.message ?? (result.signal ? `signal ${result.signal}` : `status ${result.status}`);
      console.error(`Formatter exited with ${cause}`);
      return 1;
    }
  }
  return 0;
};

// npm starts bins through a symlink (node_modules/.bin): compare real paths.
if (process.argv[1] && fs.realpathSync(fileURLToPath(import.meta.url)) === fs.realpathSync(path.resolve(process.argv[1]))) {
  process.exitCode = await main(process.argv.slice(2));
}
