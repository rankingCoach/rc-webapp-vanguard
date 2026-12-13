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

const fileCheckers = new WeakMap();
/**
 * The declaration `identifier` resolves to by scope inside its own file (no lib, imports not followed): an import
 * specifier, a parameter, a local. Undefined for a name the file does not declare (a global).
 */
export const declarationOf = (sf, identifier) => {
  let checker = fileCheckers.get(sf);
  if (!checker) {
    const host = {
      getSourceFile: (name) => (name === sf.fileName ? sf : undefined),
      getDefaultLibFileName: () => '',
      writeFile: () => {},
      getCurrentDirectory: () => '/',
      getCanonicalFileName: (name) => name,
      useCaseSensitiveFileNames: () => true,
      getNewLine: () => '\n',
      fileExists: (name) => name === sf.fileName,
      readFile: () => undefined,
    };
    checker = ts.createProgram([sf.fileName], { noLib: true, noResolve: true, types: [], allowJs: true }, host).getTypeChecker();
    fileCheckers.set(sf, checker);
  }
  return checker.getSymbolAtLocation(identifier)?.declarations?.[0];
};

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
 * Where the Vanguard 4 → 5 migration guide covers a listed site: `migration-guide-4-to-5.md#<section id>`, by codemod
 * and reason, following the row → section map of the coverage audit (v4-to-v5-coverage.md). `GUIDE_SECTIONS` is the
 * closed set of ids the report can print. Undefined for a codemod-internal reason (`output-does-not-parse`).
 */
export const GUIDE_FILE = 'migration-guide-4-to-5.md';
export const GUIDE_SECTIONS = {
  imports: '4-use-public-import-paths',
  entryPoints: 'package-entry-points-and-removed-types',
  mocks: 'shared-helpers-lazy-imports-and-mocks',
  styles: 'stylesheets-selectors-and-removed-tokens',
  props: '5-migrate-controlled-props-and-selectors',
  changeDetails: 'change-details-autocomplete-slider-radiobuttongroup-and-missing-values',
  perComponent:
    'timepicker-avatarcheckbox-togglebutton-tabs-starrating-datetimepicker-richtexteditor-togglerwithtext-treeview-and-menu',
  forms: 'forms-pending-searches-and-the-host-environment',
};
const S = GUIDE_SECTIONS;
// Coverage rows 1–6 and 19: deep, removed and unresolvable entry points.
const ENTRY_POINT_REASONS = [
  'deep-dist-import',
  'deep-dist-declaration',
  'default-import',
  'namespace-import',
  'side-effect-import',
  're-export-from-root',
  'not-exported-in-5',
  'removed-type',
  'removed-utility-styles',
  'ts-paths-alias',
];
export const REASON_SECTIONS = {
  ...Object.fromEntries(ENTRY_POINT_REASONS.map((reason) => [reason, S.entryPoints])),
  'dynamic-import-of-root': S.mocks, // row 18
  'removed-token': S.styles, // rows 12–13
  'manual-by-rule': S.perComponent, // rows 49, 71–73
  'native-event': S.changeDetails, // row 28
  'radio-undefined-with-possible-null-option': S.changeDetails, // row 31
  'slider-commit-payload': S.changeDetails, // row 30
  'field-names-take-over': S.forms, // row 35
  'search-cancel-not-wired': S.forms, // rows 80–81
};
const CODEMOD_SECTIONS = { 'subpath-imports': S.imports, 'controlled-props': S.props, 'mui-class-selectors': S.styles };
export const guideAnchor = (codemod, reason) => {
  const section = Object.hasOwn(REASON_SECTIONS, reason)
    ? REASON_SECTIONS[reason]
    : /(^mock-|vitest|jest)/.test(reason) // rows 17, 18, 33
      ? S.mocks
      : /^uses-old-argument-/.test(reason) // row 29
        ? S.changeDetails
        : CODEMOD_SECTIONS[codemod];
  return section && `${GUIDE_FILE}#${section}`;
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

/**
 * Skip reasons of a root `vanguard` mock left as written. Once the code under test imports subpaths, such a mock no
 * longer intercepts anything: listed apart, first, in every report.
 */
export const INERT_MOCK_REASONS = new Set([
  'vitest-root-module-promise',
  'jest-root-mock',
  'ordered-vitest-root-mock',
  'non-top-level-vitest-root-mock',
  'opaque-vitest-mock-factory',
  'unmapped-vitest-mock-exports',
  'conflicting-vitest-mock',
  'live-root-vitest-mock',
  'vitest-mock-reachable-only-via-setup-or-unknown',
]);
export const inertMocks = (report) => report.skipped.filter(({ reason }) => INERT_MOCK_REASONS.has(reason));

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
  const site = (s) => {
    const anchor = guideAnchor(report.codemod, s.reason);
    return `${rel(s.file)}:${s.line} ${s.reason}${s.detail ? ` (${s.detail})` : ''}${anchor ? ` → ${anchor}` : ''}`;
  };
  const inert = inertMocks(report);
  if (inert.length) {
    lines.push(`mocks that no longer intercept anything: ${inert.length}`);
    for (const s of inert) lines.push(`  ${site(s)}`);
  }
  for (const [rule, n] of Object.entries(report.counts).sort((a, b) => b[1] - a[1])) lines.push(`  ${rule}: ${n}`);
  for (const [title, items] of [
    ['skipped (left untouched)', report.skipped],
    ['flagged (changed, needs a look)', report.flagged],
  ]) {
    lines.push(`${title}: ${items.length}`);
    for (const [reason, n] of groupCount(items)) lines.push(`  ${reason}: ${n}`);
    if (list)
      for (const s of items) lines.push(`    ${site(s)}`);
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
