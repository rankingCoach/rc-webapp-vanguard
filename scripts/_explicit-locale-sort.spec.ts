import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, test } from 'vitest';

// A localeCompare call without a locale sorts by the process default locale. On a Linux CI runner with LANG=C that can be
// en_US_POSIX (ASCII order), on macOS en-US, so shipped files ordered with it (THIRD_PARTY_NOTICES.txt,
// .entry-files.json, vendored MUI types, docs/, subpaths) could differ by platform. Every call names its locale.
const root = join(__dirname, '..');
const call = ['locale', 'Compare('].join('');

const sources = (): string[] => {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.(c|m)?(j|t)sx?$/.test(name)) out.push(path);
    }
  };
  walk(join(root, 'config'));
  walk(join(root, 'scripts'));
  for (const name of readdirSync(root)) if (/^vite\.config.*\.ts$/.test(name)) out.push(join(root, name));
  return out.sort();
};

/** Arguments of every call in `text`, split on top-level commas. */
export const callArguments = (text: string): string[][] => {
  const calls: string[][] = [];
  for (let at = text.indexOf(call); at !== -1; at = text.indexOf(call, at + call.length)) {
    const args: string[] = [];
    let depth = 0;
    let current = '';
    for (let i = at + call.length; i < text.length; i++) {
      const c = text[i];
      if (depth === 0 && c === ')') break;
      if ('([{'.includes(c)) depth++;
      if (')]}'.includes(c)) depth--;
      if (depth === 0 && c === ',') {
        args.push(current.trim());
        current = '';
      } else current += c;
    }
    args.push(current.trim());
    calls.push(args.filter(Boolean));
  }
  return calls;
};

// Review 63 B1: every way to reach the process default locale must be reported (built at run time).
const L = ['locale', 'Compare'].join('');
const C = ['Intl', 'Collator'].join('.');
export const BYPASSES = [
  `a.${L}\n(b)`,
  `a.${L}?.(b)`,
  `a?.${L}?.(b)`,
  `a.${L}("a,b")`,
  `a.${L}(b, undefined)`,
  `a.${L}(b, void 0)`,
  `a['${L}'](b)`,
  `new ${C}()`,
  `new ${C}(undefined, { numeric: true })`,
  `${C}()`,
];
export const ALLOWED = [`a.${L}(b, 'en')`, `a?.${L}?.(b, 'en')`, `new ${C}('en')`, `const s = "${L}(b)"; // ${L}(b)`];

/** Calls that sort by the process default locale, as `line: text`. */
export const defaultLocaleCalls = (text: string): string[] =>
  callArguments(text)
    .filter((args) => args.length < 2)
    .map((args) => args.join(', '));

describe('explicit locale sort', () => {
  test.each(BYPASSES)('reports %s', (source) => {
    expect(defaultLocaleCalls(source)).toHaveLength(1);
  });

  test.each(ALLOWED)('allows %s', (source) => {
    expect(defaultLocaleCalls(source)).toEqual([]);
  });

  test('the scanner counts arguments', () => {
    expect(callArguments(`a.${call}b)`)).toEqual([['b']]);
    expect(callArguments(`a.${call}f(b, c), 'en')`)).toEqual([['f(b, c)', "'en'"]]);
    expect(callArguments('nothing here')).toEqual([]);
  });

  test('every call in config/, scripts/ and vite.config*.ts names a locale', () => {
    const bare = sources().flatMap((file) => {
      const text = readFileSync(file, 'utf8');
      return callArguments(text)
        .filter((args) => args.length < 2)
        .map((args) => `${relative(root, file)}: ${call}${args.join(', ')})`);
    });
    expect(bare).toEqual([]);
  });
});
