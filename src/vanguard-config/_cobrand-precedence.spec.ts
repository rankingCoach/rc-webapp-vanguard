import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { compileString } from 'sass';
import { describe, expect, test } from 'vitest';
import cobrand from './cobrand-vars.json';
import registry from './knobs.registry.json';

/**
 * R1-10 F2: a 4.0 co-brand (reseller) theme variable always wins over a knob, in classic and in the default preset.
 * The theme sets e.g. `:root { --buttons-border-radius: 60px }` (1&1), unlayered; a project sets the knob in
 * @layer vanguard.config. Both are plain custom properties, so the winner is decided by the reading expression alone:
 * the theme variable must be the outer var(). Proven on the compiled declaration, resolved like the browser does.
 */
const root = path.resolve(__dirname, '../..');
type Knob = { id: string; kind: string; var?: string; classic: unknown; default: unknown; cobrandVar?: string; source: { file: string } };
const knobs = registry.knobs as Knob[];
const THEME_VARS = new Set(cobrand.vars);

const compileFile = (file: string) =>
  compileString(fs.readFileSync(path.join(root, file), 'utf8'), {
    url: pathToFileURL(path.join(root, file)),
    loadPaths: [path.join(root, 'src/styles')],
    importers: [
      {
        findFileUrl: (url) => (url.startsWith('@styles/') ? pathToFileURL(path.join(root, 'src/styles', url.slice(8))) : null),
      },
    ],
    logger: { warn: () => {} },
  }).css;

/** Resolves var() the way the computed value does, for the given custom properties. */
const resolveVars = (expr: string, env: Record<string, string>): string => {
  const at = expr.search(/var\(/);
  if (at < 0) return expr;
  let depth = 0;
  let end = at + 4;
  for (; end < expr.length; end += 1) {
    if (expr[end] === '(') depth += 1;
    else if (expr[end] === ')' && depth-- === 0) break;
  }
  const inner = expr.slice(at + 4, end);
  const comma = inner.indexOf(',');
  const name = (comma < 0 ? inner : inner.slice(0, comma)).trim();
  const value = name in env ? env[name] : comma < 0 ? '' : resolveVars(inner.slice(comma + 1).trim(), env);
  return resolveVars(expr.slice(0, at) + value + expr.slice(end + 1), env);
};

// --vgk-* knobs wrap a component's value; --dl-* tokens take theme values (brand colours) by design.
const tokenKnobs = knobs.filter((k) => k.kind === 'token' && k.var?.startsWith('--vgk-'));
const shadowing = tokenKnobs.filter((k) => k.cobrandVar);

describe('co-brand theme variables win over knobs (R1-10 F2)', () => {
  test('the knobs that shadow an existing co-brand variable', () => {
    expect(shadowing.map((k) => [k.id, k.cobrandVar])).toEqual([
      ['button.radius', '--buttons-border-radius'],
      ['button.cornerShape', '--button-corner-shape'],
    ]);
    for (const k of shadowing) expect(THEME_VARS.has(k.cobrandVar!), k.cobrandVar).toBe(true);
  });

  test.each(tokenKnobs.map((k) => [k.id, k] as const))('%s: classic and default read no theme variable', (_id, k) => {
    const read = [...`${k.classic} ${k.default}`.matchAll(/var\(\s*(--[\w-]+)/g)].map((m) => m[1]);
    expect(read.filter((v) => THEME_VARS.has(v))).toEqual([]);
  });

  test.each(shadowing.map((k) => [k.id, k] as const))(
    '%s: the reseller value wins in classic and in the default preset; the knob applies only without it',
    (_id, k) => {
      const css = compileFile(k.source.file);
      const values = [...css.matchAll(/:\s*([^;{}]*var\(\s*--vgk-[^;{}]*);/g)]
        .map((m) => m[1].trim())
        .filter((v) => v.includes(`var(${k.var},`));
      expect(values.length, `declarations reading ${k.var}`).toBeGreaterThan(0);
      const theme = k.cobrandVar!;
      const classic = resolveVars(values[0], {});
      for (const value of values) {
        // classic preset: the knob is unset (classic reset) — the reseller's value
        expect(resolveVars(value, { [theme]: '60px' })).toBe('60px');
        // default preset with a project override in @layer vanguard.config — still the reseller's value
        expect(resolveVars(value, { [theme]: '60px', [k.var!]: '6px' })).toBe('60px');
        // no reseller: the knob applies
        expect(resolveVars(value, { [k.var!]: '6px' })).toBe('6px');
        // neither: the 4.0 fallback
        expect(resolveVars(value, {})).toBe(classic);
      }
    },
  );
});
