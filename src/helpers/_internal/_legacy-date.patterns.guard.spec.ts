/**
 * Guard for the thin date core (date-fns stream, group 4; watchdog ruling 1.1 / 2).
 *
 * 1. Every pattern that reaches the core from shipped src is collected and resolved: `formatLegacy`,
 *    `parseWithFormat`, the file-private `formatInput` of date-helpers and the calendar adapter's `adapter.format`.
 *    A pattern argument may be a literal, a template or conditional of resolvable parts, a class field, a local
 *    `const`/`let` (every assignment), a known pattern function (`getHourFormat`) or a typed token union. Anything else
 *    fails as unresolved: a new dynamic pattern needs a reviewed entry here, never a silent pass.
 * 2. Every resolved pattern may use only the supported tokens, and no `[...]` / `\x` escapes.
 * 3. The core supports exactly those tokens (its exported token lists), so a cut token cannot come back unnoticed and a
 *    token in use cannot be cut. Parsing also keeps the tokens of the ISO formats `parseLegacy` uses (approved P2').
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import * as core from '@helpers/_internal/legacy-date';
import { describe, expect, it } from 'vitest';

const SRC = resolve(__dirname, '../..');
const CORE_FILE = 'helpers/_internal/legacy-date.ts';
const TEST_ONLY =
  /(\.spec\.tsx?|\.stories\.tsx?|\.test-helper\.tsx?|[./]_[^/]*\.(mui-)?reference\.tsx?)$|\/stories\//;

/** Approved by the watchdog (group 4): F1–F7 cut, F8 (h, a) kept; P1–P2 cut. */
const FORMAT_TOKENS = [
  'YYYY',
  'YY',
  'yyyy',
  'MM',
  'MMM',
  'MMMM',
  'DD',
  'D',
  'ddd',
  'dddd',
  'HH',
  'H',
  'hh',
  'h',
  'mm',
  'm',
  'ss',
  'A',
  'a',
  'Z',
];
const PARSE_TOKENS = ['YYYY', 'MM', 'M', 'DD', 'D', 'MMM', 'HH', 'hh', 'mm', 'ss', 'A'];
/** Approved P2': the tokens of moment's ISO 8601 formats, kept for `parseLegacy` only (week and ordinal dates). */
const ISO_TOKENS = ['YYYYYY', 'YYYY', 'MM', 'DD', 'GGGG', 'WW', 'E', 'DDD', 'HH', 'mm', 'ss', 'SSSS', 'Z'];
/** Letters that moment prints as themselves (not tokens). */
const LITERAL_LETTERS = ['T'];

type Kind = 'format' | 'parse';
type Site = { file: string; line: number; kind: Kind; utc: boolean; expr: string; patterns: string[] };
type Unresolved = { file: string; line: number; expr: string };

// ---------------------------------------------------------------------------------------------------------------
// Source scanning

/** Index just past the expression/argument list that starts at `start`, stopping at a top-level char in `stops`. */
const scanTo = (src: string, start: number, stops: string): number => {
  let depth = 0;
  for (let i = start; i < src.length; i++) {
    const c = src[i];
    if (c === "'" || c === '"') {
      for (i++; i < src.length && src[i] !== c; i++) if (src[i] === '\\') i++;
    } else if (c === '`') {
      for (i++; i < src.length && src[i] !== '`'; i++) {
        if (src[i] === '\\') i++;
        else if (src[i] === '$' && src[i + 1] === '{') i = scanTo(src, i + 2, '}');
      }
    } else if ('([{'.includes(c)) depth++;
    else if (depth === 0 && stops.includes(c)) return i;
    else if (')]}'.includes(c)) depth--;
  }
  return src.length;
};

/** Top-level arguments of the call whose `(` is at `open`. */
const callArgs = (src: string, open: number): string[] => {
  const args: string[] = [];
  let i = open + 1;
  for (;;) {
    const end = scanTo(src, i, ',)');
    const arg = src.slice(i, end).trim();
    if (arg) args.push(arg);
    if (src[end] !== ',') return args;
    i = end + 1;
  }
};

/** Split `expr` at its top-level `?` / `:` (a conditional), or undefined. */
const conditional = (expr: string): [string, string] | undefined => {
  const q = scanTo(expr, 0, '?');
  if (q >= expr.length) return undefined;
  const colon = scanTo(expr, q + 1, ':');
  if (colon >= expr.length) return undefined;
  return [expr.slice(q + 1, colon).trim(), expr.slice(colon + 1).trim()];
};

const lineOf = (src: string, index: number) => src.slice(0, index).split('\n').length;
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

type Context = {
  file: string;
  src: string;
  /** Identifiers that are pass-through parameters of a sink (resolved at the sink's own call sites). */
  passThrough: string[];
  /** Reviewed non-literal expressions: file → expression → values (each grounded in source below). */
  known: Record<string, string[]>;
  /** Functions returning a pattern: name → values. */
  functions: Record<string, string[]>;
};

const PASS = Symbol('pass-through');

/** Resolve an expression to its possible string values; undefined when it cannot be resolved. */
const resolveExpr = (expr: string, ctx: Context, seen = new Set<string>()): string[] | typeof PASS | undefined => {
  const e = expr
    .trim()
    .replace(/^\((.*)\)$/s, '$1')
    .trim();
  if (seen.has(e)) return undefined;
  const next = new Set(seen).add(e);
  const lit = /^'((?:[^'\\]|\\.)*)'$|^"((?:[^"\\]|\\.)*)"$/s.exec(e);
  if (lit) return [(lit[1] ?? lit[2]).replace(/\\(.)/g, '$1')];
  const cond = conditional(e);
  if (cond) {
    const parts = cond.map((branch) => resolveExpr(branch, ctx, next));
    if (parts.some((p) => p === undefined || p === PASS)) return undefined;
    return [...new Set((parts as string[][]).flat())];
  }
  if (/^`[\s\S]*`$/.test(e)) {
    let values = [''];
    let i = 1;
    while (i < e.length - 1) {
      if (e[i] === '$' && e[i + 1] === '{') {
        const end = scanTo(e, i + 2, '}');
        const inner = resolveExpr(e.slice(i + 2, end), ctx, next);
        if (inner === undefined || inner === PASS) return undefined;
        values = values.flatMap((v) => inner.map((x) => v + x));
        i = end + 1;
      } else {
        const start = i;
        while (i < e.length - 1 && !(e[i] === '$' && e[i + 1] === '{')) i += e[i] === '\\' ? 2 : 1;
        const text = e.slice(start, i).replace(/\\(.)/g, '$1');
        values = values.map((v) => v + text);
      }
    }
    return values;
  }
  if (e in ctx.known) return ctx.known[e];
  const call = /^([A-Za-z_$][\w$]*)\(/.exec(e);
  if (call && call[1] in ctx.functions && scanTo(e, call[0].length, ')') === e.length - 1)
    return ctx.functions[call[1]];
  const field = /^this\.([A-Za-z_$][\w$]*)$/.exec(e);
  if (field) {
    const m = new RegExp(`^\\s*(?:readonly\\s+)?${escapeRe(field[1])}\\s*(?::[^=;\\n]+)?=`, 'm').exec(ctx.src);
    if (!m) return undefined;
    const start = m.index + m[0].length;
    return resolveExpr(ctx.src.slice(start, scanTo(ctx.src, start, ';\n')), ctx, next);
  }
  if (/^[A-Za-z_$][\w$]*$/.test(e)) {
    if (ctx.passThrough.includes(e)) return PASS;
    // every declaration / assignment of the identifier in the file (a `let` reassigned in branches)
    const re = new RegExp(`(?:\\b(?:const|let|var)\\s+)?(?<![.\\w$])${escapeRe(e)}\\s*(?::[^=;\\n]+)?=(?![=>])`, 'g');
    const values: string[] = [];
    let found = false;
    for (let m = re.exec(ctx.src); m; m = re.exec(ctx.src)) {
      const start = m.index + m[0].length;
      const value = resolveExpr(ctx.src.slice(start, scanTo(ctx.src, start, ';\n')), ctx, next);
      if (value === undefined || value === PASS) return undefined;
      values.push(...value);
      found = true;
    }
    return found ? [...new Set(values)] : undefined;
  }
  return undefined;
};

type Sink = { name: RegExp; kind: Kind; files?: string[] };
const SINKS: Sink[] = [
  { name: /(?<![.\w$])formatLegacy\(/g, kind: 'format' },
  { name: /(?<![.\w$])parseWithFormat\(/g, kind: 'parse' },
  { name: /(?<![.\w$])formatInput\(/g, kind: 'format', files: ['helpers/date-helpers.ts'] },
  { name: /(?<![\w$])adapter\.format\(/g, kind: 'format' },
];

type Grounding = {
  passThrough: Record<string, string[]>;
  known: Record<string, Record<string, string[]>>;
  functions: Record<string, string[]>;
  defaultLocal: string;
  defaultUtc: string;
};

const collectSites = (files: Record<string, string>, grounding: Grounding) => {
  const sites: Site[] = [];
  const unresolved: Unresolved[] = [];
  for (const [file, src] of Object.entries(files)) {
    if (file === CORE_FILE) continue;
    const ctx: Context = {
      file,
      src,
      passThrough: grounding.passThrough[file] ?? [],
      known: grounding.known[file] ?? {},
      functions: grounding.functions,
    };
    for (const sink of SINKS) {
      if (sink.files && !sink.files.includes(file)) continue;
      for (const m of src.matchAll(sink.name)) {
        const open = m.index! + m[0].length - 1;
        const args = callArgs(src, open);
        const line = lineOf(src, m.index!);
        const utc = args[2] === 'true';
        if (args.length < 2) {
          if (sink.kind === 'parse') unresolved.push({ file, line, expr: '<missing format>' });
          else
            sites.push({
              file,
              line,
              kind: sink.kind,
              utc,
              expr: '<default>',
              patterns: [utc ? grounding.defaultUtc : grounding.defaultLocal],
            });
          continue;
        }
        const value = resolveExpr(args[1], ctx);
        if (value === PASS) continue;
        if (value === undefined) unresolved.push({ file, line, expr: args[1] });
        else sites.push({ file, line, kind: sink.kind, utc, expr: args[1], patterns: value });
      }
    }
  }
  return { sites, unresolved };
};

/** moment-style tokens of a pattern; escapes and unknown letters are returned as violations. */
const tokensOf = (pattern: string, supported: string[]) => {
  const tokens: string[] = [];
  const violations: string[] = [];
  for (let i = 0; i < pattern.length; ) {
    const c = pattern[i];
    if (c === '[' || c === '\\') {
      violations.push(`escape '${c}' in '${pattern}'`);
      i++;
    } else if (/[A-Za-z]/.test(c)) {
      let j = i;
      while (pattern[j] === c) j++;
      const token = pattern.slice(i, j);
      if (supported.includes(token)) tokens.push(token);
      else if (!LITERAL_LETTERS.includes(token)) violations.push(`token '${token}' in '${pattern}'`);
      i = j;
    } else i++;
  }
  return { tokens, violations };
};

// ---------------------------------------------------------------------------------------------------------------
// Shipped src and the grounding of every non-literal entry

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
const shipped = Object.fromEntries(
  walk(SRC)
    .map((path) => relative(SRC, path))
    .filter((path) => !TEST_ONLY.test(`/${path}`))
    .map((path) => [path, readFileSync(resolve(SRC, path), 'utf8')]),
);
const read = (file: string) => {
  if (!(file in shipped)) throw new Error(`grounding file missing: ${file}`);
  return shipped[file];
};
const must = (re: RegExp, file: string) => {
  const m = re.exec(read(file));
  if (!m) throw new Error(`grounding moved: ${re} not found in ${file}`);
  return m;
};

/** `getHourFormat = (showAmPm = false) => showAmPm ? 'A' : 'B'` (format-utils). */
const hourFormats = (() => {
  const m = must(
    /export const getHourFormat = \(showAmPm = false\) => \{\s*return showAmPm \? '([^']+)' : '([^']+)';\s*\};/,
    'helpers/format-utils.ts',
  );
  return [m[1], m[2]];
})();
/** The DateField section token union (`type Token = 'MM' | 'DD' | 'YYYY'`), the only tokens `parseFieldFormat` emits. */
const sectionTokens = (() => {
  const file = 'core/DatePicker/date-field-sections.ts';
  const union = must(/^type Token = ((?:'[A-Za-z]+'(?: \| )?)+);$/m, file)[1].match(/[A-Za-z]+/g)!;
  const emitted = must(/format\.matchAll\(\/([A-Za-z|]+)\/g\)/, file)[1].split('|');
  if ([...emitted].sort().join() !== [...union].sort().join())
    throw new Error(`section tokens ${emitted} ≠ union ${union}`);
  return union;
})();
/** formatLegacy's default patterns: UTC `formatUtc(date, A)` + a literal 'Z'; local `pattern || B`. */
const defaultUtc = must(/: `\$\{formatUtc\(date, '([^']+)'\)\}Z`;/, CORE_FILE)[1];
const defaultLocal = must(/toDateFnsPattern\(pattern \|\| '([^']+)'\)/, CORE_FILE)[1];

const GROUNDING: Grounding = {
  passThrough: {
    // `const formatInput = (input, pattern) => … formatLegacy(…, pattern)`: file-private, its callers are sinks
    'helpers/date-helpers.ts': ['pattern'],
    // `format: (value, pattern) => formatLegacy(value, pattern)`: its callers are the `adapter.format(…)` sinks
    'core/DatePicker/calendar-adapter.ts': ['pattern'],
  },
  known: {
    'core/DatePicker/date-field-sections.ts': { token: sectionTokens },
    'core/DatePicker/DateField.tsx': { 'section.token': sectionTokens },
  },
  functions: { getHourFormat: hourFormats },
  defaultLocal,
  defaultUtc,
};

const { sites, unresolved } = collectSites(shipped, GROUNDING);

// ---------------------------------------------------------------------------------------------------------------

describe('the checker itself (synthetic sources)', () => {
  const grounding: Grounding = {
    passThrough: {},
    known: {},
    functions: { fmt: ['HH:mm'] },
    defaultLocal: 'YYYY',
    defaultUtc: '[Z]',
  };
  const check = (src: string) => collectSites({ 'x.ts': src }, grounding);

  it('resolves literals, templates, conditionals, class fields, let reassignments and pattern functions', () => {
    const { sites: found, unresolved: none } = check(`
      class F {
        day: string = 'DD';
        month = "MMM";
        go = (d) => formatLegacy(d, \`\${this.day} \${this.month}\`);
      }
      let from = fmt(true);
      if (x) { from = 'hh:mm A'; }
      parseWithFormat(s, from);
      formatLegacy(d, flag ? 'h:mm a' : 'YYYY');
      formatLegacy(d);
    `);
    expect(none).toEqual([]);
    expect(found.map((s) => s.patterns)).toEqual([['DD MMM'], ['h:mm a', 'YYYY'], ['YYYY'], ['HH:mm', 'hh:mm A']]);
  });

  it('reports what it cannot resolve', () => {
    expect(
      check('formatLegacy(d, props.pattern); parseWithFormat(s, getIt()); parseWithFormat(s);').unresolved.map(
        (u) => u.expr,
      ),
    ).toEqual(['props.pattern', 'getIt()', '<missing format>']);
  });

  it('flags unsupported tokens and escapes', () => {
    expect(tokensOf('Do MMM YYYY [at] HH\\h', FORMAT_TOKENS).violations).toEqual([
      "token 'o' in 'Do MMM YYYY [at] HH\\h'",
      "escape '[' in 'Do MMM YYYY [at] HH\\h'",
      "token 't' in 'Do MMM YYYY [at] HH\\h'",
      "escape '\\' in 'Do MMM YYYY [at] HH\\h'",
    ]);
    expect(tokensOf('YYYY-MM-DDTHH:mm:ssZ', FORMAT_TOKENS)).toEqual({
      tokens: ['YYYY', 'MM', 'DD', 'HH', 'mm', 'ss', 'Z'],
      violations: [],
    });
  });
});

describe('every pattern reaching the core from shipped src', () => {
  it('is resolved', () => {
    expect(unresolved).toEqual([]);
  });

  it('is found at every textual call (no aliasing of the core functions)', () => {
    for (const [file, text] of Object.entries(shipped)) {
      if (file === CORE_FILE) continue;
      const src = text.replace(/\/\*[\s\S]*?\*\/|(?<![:'"])\/\/.*$/gm, '');
      for (const name of ['formatLegacy', 'parseWithFormat']) {
        const mentions = src.match(new RegExp(`(?<![.\\w$])${name}\\b`, 'g'))?.length ?? 0;
        const calls = src.match(new RegExp(`(?<![.\\w$])${name}\\(`, 'g'))?.length ?? 0;
        const imports = new RegExp(`import[^;]*\\b${name}\\b[^;]*from '@helpers/_internal/legacy-date'`).test(src)
          ? 1
          : 0;
        expect(`${file} ${name}: ${mentions - calls - imports}`).toBe(`${file} ${name}: 0`);
      }
      expect(`${file}: ${/\{[^}]*\bformat\b[^}]*\}\s*=\s*adapter\b|=\s*adapter\.format\b(?!\()/.test(src)}`).toBe(
        `${file}: false`,
      );
    }
    expect(read('helpers/date-helpers.ts')).toMatch(/^const formatInput = /m);
    expect(sites.length).toBeGreaterThanOrEqual(50);
  });

  it('uses only the supported format tokens, without escapes', () => {
    const violations = sites
      .filter((s) => s.kind === 'format')
      .flatMap((s) =>
        s.patterns.flatMap((p) => tokensOf(p, FORMAT_TOKENS).violations.map((v) => `${s.file}:${s.line} ${v}`)),
      );
    expect(violations).toEqual([]);
  });

  it('uses only the supported parse tokens, without escapes', () => {
    const violations = sites
      .filter((s) => s.kind === 'parse')
      .flatMap((s) =>
        s.patterns.flatMap((p) => tokensOf(p, PARSE_TOKENS).violations.map((v) => `${s.file}:${s.line} ${v}`)),
      );
    expect(violations).toEqual([]);
  });

  it('uses every supported token (the supported sets are exactly what src needs)', () => {
    const used = (kind: Kind) =>
      [
        ...new Set(
          sites
            .filter((s) => s.kind === kind)
            .flatMap((s) => s.patterns.flatMap((p) => tokensOf(p, FORMAT_TOKENS.concat(PARSE_TOKENS)).tokens)),
        ),
      ].sort();
    expect(used('format')).toEqual([...FORMAT_TOKENS].sort());
    expect(used('parse')).toEqual([...PARSE_TOKENS].sort());
    // GUARD_INVENTORY=<file>: write the resolved sites for the record
    const out = process.env.GUARD_INVENTORY;
    if (out)
      writeFileSync(
        out,
        JSON.stringify(
          {
            sites: sites.length,
            formatTokens: used('format'),
            parseTokens: used('parse'),
            patterns: sites.map(
              (s) => `${s.file}:${s.line} ${s.kind}${s.utc ? ' utc' : ''} ${JSON.stringify(s.patterns)}`,
            ),
          },
          null,
          1,
        ),
      );
  });
});

describe('the core supports exactly the approved tokens', () => {
  it('format', () => {
    expect([...core.SUPPORTED_FORMAT_TOKENS].sort()).toEqual([...FORMAT_TOKENS].sort());
  });
  it('parse: the call-site set', () => {
    expect([...core.SUPPORTED_PARSE_TOKENS].sort()).toEqual([...PARSE_TOKENS].sort());
  });
  it('parse: the ISO set parseLegacy uses internally (typed ISO text stays as moment read it)', () => {
    expect([...core.ISO_PARSE_TOKENS].sort()).toEqual([...ISO_TOKENS].sort());
  });
  it('parse: the parse table is exactly the call-site set plus the ISO set', () => {
    expect([...core.PARSE_TABLE_TOKENS].sort()).toEqual([...new Set([...PARSE_TOKENS, ...ISO_TOKENS])].sort());
  });
});
