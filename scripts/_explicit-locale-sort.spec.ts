import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import ts from 'typescript5';
import { describe, expect, test } from 'vitest';

// A locale comparison without a named locale sorts by the process default locale. On a Linux CI runner with
// LANG=C that can be en_US_POSIX (ASCII order), on macOS en-US, so shipped files ordered with it
// (THIRD_PARTY_NOTICES.txt, .entry-files.json, vendored MUI types, docs/, subpaths) could differ by platform.
// Every comparison names its locale. The scan parses the source (TypeScript AST), so layout, optional calls,
// string arguments and comments cannot hide or fake a call.
const root = join(__dirname, '..');
const L = ['locale', 'Compare'].join('');
const C = ['Intl', 'Collator'].join('.');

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

const unwrap = (node: ts.Expression): ts.Expression =>
  ts.isParenthesizedExpression(node) || ts.isNonNullExpression(node) || ts.isAsExpression(node) ? unwrap(node.expression) : node;

/** `undefined`, `void <x>`, or no argument at all: the process default locale. */
const isDefaultLocale = (arg: ts.Expression | undefined): boolean => {
  if (!arg) return true;
  const node = unwrap(arg);
  return (ts.isIdentifier(node) && node.text === 'undefined') || ts.isVoidExpression(node);
};

const memberName = (node: ts.Expression): string | undefined => {
  const callee = unwrap(node);
  if (ts.isPropertyAccessExpression(callee)) return callee.name.text;
  if (ts.isElementAccessExpression(callee) && ts.isStringLiteralLike(callee.argumentExpression)) return callee.argumentExpression.text;
  return undefined;
};

const isIntlCollator = (node: ts.Expression): boolean => {
  const callee = unwrap(node);
  return (
    (ts.isPropertyAccessExpression(callee) || ts.isElementAccessExpression(callee)) &&
    memberName(callee) === 'Collator' &&
    ts.isIdentifier(unwrap(callee.expression)) &&
    (unwrap(callee.expression) as ts.Identifier).text === 'Intl'
  );
};

/** Comparisons that use the process default locale, as `line: source`. */
export const defaultLocaleCalls = (text: string, fileName = 'fixture.ts'): string[] => {
  const file = ts.createSourceFile(fileName, text, ts.ScriptTarget.Latest, true, /x$/.test(fileName) ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const found: string[] = [];
  const report = (node: ts.Node) => {
    const line = file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1;
    found.push(`${line}: ${node.getText(file).replace(/\s+/g, ' ')}`);
  };
  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node) && memberName(node.expression) === L && isDefaultLocale(node.arguments[1])) report(node);
    if ((ts.isCallExpression(node) || ts.isNewExpression(node)) && isIntlCollator(node.expression) && isDefaultLocale(node.arguments?.[0])) {
      report(node);
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
};

// Review 63 B1: every way to reach the process default locale must be reported (built at run time).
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
  // Review 63b F1/F2: empty, spread or non-literal locales, and the toLocale* transforms.
  `a.${L}(b, [])`,
  `new ${C}([])`,
  `a.${L}(b, ...[])`,
  `a.${L}(b, locale)`,
  `a.${L}(b, '')`,
  `a.${L}(b, ['en', x])`,
  `s.toLocaleLowerCase()`,
  `s.toLocaleUpperCase()`,
  `n.toLocaleString()`,
  `d.toLocaleDateString()`,
  `d.toLocaleTimeString(undefined, { hour: 'numeric' })`,
  `s.toLocaleLowerCase([])`,
];
export const ALLOWED = [
  `a.${L}(b, 'en')`,
  `a?.${L}?.(b, 'en')`,
  `new ${C}('en')`,
  `const s = "${L}(b)"; // ${L}(b)`,
  `a.${L}(b, ['en', 'de'])`,
  `s.toLocaleLowerCase('en')`,
  `n.toLocaleString('en', { maximumFractionDigits: 1 })`,
];

describe('explicit locale sort', () => {
  test.each(BYPASSES)('reports %s', (source) => {
    expect(defaultLocaleCalls(source)).toHaveLength(1);
  });

  test.each(ALLOWED)('allows %s', (source) => {
    expect(defaultLocaleCalls(source)).toEqual([]);
  });

  test('every comparison in config/, scripts/ and vite.config*.ts names a locale', () => {
    const files = sources();
    expect(files.length).toBeGreaterThan(50);
    const bare = files.flatMap((path) =>
      defaultLocaleCalls(readFileSync(path, 'utf8'), path).map((hit) => `${relative(root, path)}:${hit}`),
    );
    expect(bare).toEqual([]);
  });
});
