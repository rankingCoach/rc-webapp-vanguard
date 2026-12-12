/**
 * Shared helpers for the Vanguard 4.0 → 5.0 codemods: the TypeScript parser, file walking, text edits and
 * the report. The codemods never write unless `write` is true; dry-run only reads.
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);

/** First candidate module that has the JS compiler API (`createSourceFile`); typescript@7 (tsgo) has none. */
export const pickTypeScript = (candidates) => {
  for (const load of candidates) {
    try {
      const mod = load();
      if (typeof mod?.createSourceFile === 'function') return mod;
    } catch {
      // not installed here: try the next one
    }
  }
  throw new Error(
    'Vanguard codemods need typescript@5 through the typescript5 dependency. ' +
      'Reinstall @rankingcoach/vanguard to restore the compiler API.',
  );
};

// The package carries an aliased compiler so the CLI can run alongside the consumer's TypeScript version.
export const ts = pickTypeScript([() => require('typescript5')]);

/** Module specifiers that resolve to the Vanguard package: root and per-component subpaths. */
export const DEFAULT_PACKAGE_NAMES = ['vanguard', '@rankingcoach/vanguard'];

export const parse = (file, text) =>
  ts.createSourceFile(
    file,
    text,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith('.tsx') || file.endsWith('.jsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );

/** Every file under `root` with one of `exts`, skipping node_modules and dot-directories. */
export const walk = (root, exts) => {
  const out = [];
  const visit = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) visit(full);
      else if (exts.some((ext) => entry.name.endsWith(ext))) out.push(full);
    }
  };
  if (fs.statSync(root).isFile()) return [root];
  visit(root);
  return out.sort();
};

/** Applies non-overlapping `{ start, end, text }` edits; throws on overlap so a bug never corrupts a file. */
export const applyEdits = (text, edits) => {
  const sorted = [...edits].sort((a, b) => b.start - a.start);
  let out = text;
  let lastStart = Number.POSITIVE_INFINITY;
  for (const edit of sorted) {
    if (edit.end > lastStart) throw new Error(`overlapping edits at ${edit.start}-${edit.end}`);
    out = out.slice(0, edit.start) + edit.text + out.slice(edit.end);
    lastStart = edit.start;
  }
  return out;
};

export const lineOf = (text, pos) => text.slice(0, pos).split('\n').length;

/**
 * Where the Vanguard 4 → 5 migration guide (migration-guide-4-to-5.md) covers a listed site, by codemod and
 * reason: mock and double sites §4b, deep and unprojectable root imports §4a, other import sites §4, controlled props
 * and selectors §5. `REASON_ANCHORS` names a reason the guide covers elsewhere, or the coverage-audit row
 * (v4-to-v5-coverage.md) while the guide has no section for it yet. Undefined for a codemod-internal reason.
 */
export const REASON_ANCHORS = {
  'not-exported-in-5': `migration guide §4a`,
  'removed-type': `migration guide §5`,
  'removed-token': 'v4-to-v5-coverage.md rows 12–13',
  'slider-commit-payload': 'v4-to-v5-coverage.md row 30',
  'field-names-take-over': 'v4-to-v5-coverage.md row 35',
  'search-cancel-not-wired': 'v4-to-v5-coverage.md rows 80–81',
};
const GUIDE = 'migration guide';
const DEEP_OR_UNPROJECTED = new Set([
  'deep-dist-import',
  'deep-dist-declaration',
  'default-import',
  'namespace-import',
  'side-effect-import',
  're-export-from-root',
  'dynamic-import-of-root',
]);
export const guideAnchor = (codemod, reason) => {
  if (Object.hasOwn(REASON_ANCHORS, reason)) return REASON_ANCHORS[reason];
  if (/(^mock-|vitest|jest)/.test(reason)) return `${GUIDE} §4b`;
  if (codemod === 'subpath-imports') return `${GUIDE} ${DEEP_OR_UNPROJECTED.has(reason) ? '§4a' : '§4'}`;
  if (codemod === 'controlled-props' || codemod === 'mui-class-selectors') return `${GUIDE} §5`;
  return undefined;
};

/** Report: counts per rule plus the list of sites left for a person. */
export const createReport = (codemod) => ({
  codemod,
  files: 0,
  filesChanged: 0,
  counts: {},
  skipped: [],
  flagged: [],
  count(rule, n = 1) {
    this.counts[rule] = (this.counts[rule] ?? 0) + n;
  },
  skip(file, line, reason, detail = '') {
    this.skipped.push({ file, line, reason, detail });
  },
  flag(file, line, reason, detail = '') {
    this.flagged.push({ file, line, reason, detail });
  },
});

const groupCount = (list) =>
  Object.entries(
    list.reduce((acc, { reason }) => {
      acc[reason] = (acc[reason] ?? 0) + 1;
      return acc;
    }, {}),
  ).sort((a, b) => b[1] - a[1]);

export const formatReport = (report, root, { list = true } = {}) => {
  const rel = (f) => path.relative(root, f) || f;
  const lines = [`${report.codemod}: ${report.files} files read, ${report.filesChanged} would change`];
  for (const [rule, n] of Object.entries(report.counts).sort((a, b) => b[1] - a[1])) lines.push(`  ${rule}: ${n}`);
  for (const [title, items] of [
    ['skipped (left untouched)', report.skipped],
    ['flagged (changed, needs a look)', report.flagged],
  ]) {
    lines.push(`${title}: ${items.length}`);
    for (const [reason, n] of groupCount(items)) lines.push(`  ${reason}: ${n}`);
    if (list)
      for (const s of items) {
        const anchor = guideAnchor(report.codemod, s.reason);
        lines.push(`    ${rel(s.file)}:${s.line} ${s.reason}${s.detail ? ` (${s.detail})` : ''}${anchor ? ` → ${anchor}` : ''}`);
      }
  }
  return lines.join('\n');
};

/** Runs `transform(file, text, report)` over files; writes only when `write` is true. */
export const runOnFiles = (files, transform, report, { write = false, onWrite } = {}) => {
  for (const file of files) {
    const text = fs.readFileSync(file, 'utf8');
    report.files += 1;
    let next = transform(file, text, report);
    // Safety net for every codemod: a TS/JS file whose output has more syntax errors than its input is left as it is.
    if (
      next !== text &&
      /\.[cm]?[jt]sx?$/.test(file) &&
      parse(file, next).parseDiagnostics.length > parse(file, text).parseDiagnostics.length
    ) {
      report.skip(file, 1, 'output-does-not-parse');
      next = text;
    }
    if (next !== text) {
      report.filesChanged += 1;
      if (write) {
        fs.writeFileSync(file, next);
        onWrite?.(file);
      }
    }
  }
  return report;
};
