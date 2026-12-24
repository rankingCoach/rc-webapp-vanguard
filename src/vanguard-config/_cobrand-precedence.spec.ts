import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { compileScssFile as compileFile, repoRoot, stripCssComments } from './_spec-scss';
import cobrand from './cobrand-vars.json';
import registry from './knobs.registry.json';

/**
 * R1-10 F2: a 4.0 co-brand (reseller) theme variable always wins over a knob, in classic and in the default preset.
 * The theme sets e.g. `:root { --buttons-border-radius: 60px }` (1&1), unlayered; a project sets the knob in
 * @layer vanguard.config. Both are plain custom properties, so the winner is decided by the reading expression alone:
 * the theme variable must be the outer var(). Proven on the compiled declaration, resolved like the browser does.
 */
type Knob = {
  id: string;
  kind: string;
  var?: string;
  classic: unknown;
  designLanguage: unknown;
  cobrandVar?: string;
  source: { file: string };
};
const knobs = registry.knobs as Knob[];
const THEME_VARS = new Set(cobrand.vars);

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

// --vgk-* knobs wrap a component's value; the role and ground look tokens take theme values (brand colours) by design.
const tokenKnobs = knobs.filter(
  (k) => k.kind === 'token' && k.var?.startsWith('--vgk-') && !k.id.startsWith('ground.') && !k.id.startsWith('role.'),
);
const shadowing = tokenKnobs.filter((k) => k.cobrandVar);

describe('co-brand theme variables win over knobs (R1-10 F2)', () => {
  test('the knobs that shadow an existing co-brand variable', () => {
    expect(shadowing.map((k) => [k.id, k.cobrandVar])).toEqual(
      expect.arrayContaining([
        ['button.radius', '--buttons-border-radius'],
        ['button.cornerShape', '--button-corner-shape'],
        ['field.radius', '--buttons-border-radius'],
        ['field.multilineRadius', '--buttons-border-radius'],
      ]),
    );
    for (const k of shadowing) expect(THEME_VARS.has(k.cobrandVar!), k.cobrandVar).toBe(true);
  });

  test.each(tokenKnobs.map((k) => [k.id, k] as const))('%s: classic and default read no theme variable', (_id, k) => {
    const read = [...`${k.classic} ${k.designLanguage}`.matchAll(/var\(\s*(--[\w-]+)/g)].map((m) => m[1]);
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

/**
 * R1-12 F4: a role token that aliases a reseller shape variable (registry `cobrandVar` on a role.* knob) can be
 * replaced by a project override, so every default-look read puts the reseller variable outermost:
 * `var(--buttons-border-radius, var(--vgk-role-ctl-radius, 999px))`. A read outside the switch (classic CSS, unchanged) must
 * have a switch-scoped twin for the same selector that does.
 */
const SWITCH = 'body[data-design-language]';
const dlShadowing = (registry.knobs as Knob[]).filter((k) => k.id.startsWith('role.') && k.cobrandVar);
const scssEntries = fs
  .readdirSync(path.join(repoRoot, 'src'), { recursive: true, encoding: 'utf8' })
  .filter((f) => f.endsWith('.scss') && !path.basename(f).startsWith('_'))
  .map((f) => path.join('src', f));

describe('default-look reads of reseller-aliased role tokens (R1-12 F4)', () => {
  test('the role tokens that alias a reseller shape variable', () => {
    expect(dlShadowing.map((k) => [k.id, k.cobrandVar])).toEqual([
      ['role.ctlRadius', '--buttons-border-radius'],
      ['role.ctlCorner', '--button-corner-shape'],
    ]);
  });

  test('every read puts the reseller variable outermost under the switch; reads outside it have such a twin', () => {
    const problems: string[] = [];
    let reads = 0;
    for (const file of scssEntries) {
      const css = compileFile(file);
      const blocks = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ selector: m[1].trim(), body: m[2] }));
      for (const k of dlShadowing) {
        const wrapped = `var(${k.cobrandVar}, var(${k.var}`;
        for (const { selector, body } of blocks) {
          const read = new RegExp(`var\\(\\s*${k.var}\\b`, 'i');
          if (read.test(body)) reads += 1;
          if (!read.test(body.replaceAll(wrapped, ''))) continue;
          const scoped = selector.split(',').every((s) => s.trim().startsWith(SWITCH));
          if (scoped) {
            problems.push(`${file}: ${selector} reads ${k.var} without ${k.cobrandVar} outermost`);
            continue;
          }
          const twin = blocks.find(
            (b) =>
              b.body.includes(wrapped) &&
              selector.split(',').every((s) => b.selector.includes(`${SWITCH} ${s.trim()}`)),
          );
          if (!twin) problems.push(`${file}: ${selector} reads ${k.var} outside the switch without a wrapped twin`);
        }
      }
    }
    expect(problems).toEqual([]);
    expect(reads).toBeGreaterThan(0);
  });

  test('resolved: reseller 60px wins over a project 6px; without the reseller the project value applies', () => {
    const value = 'var(--buttons-border-radius, var(--vgk-role-ctl-radius, 999px))';
    expect(resolveVars(value, { '--buttons-border-radius': '60px', '--vgk-role-ctl-radius': '6px' })).toBe('60px');
    expect(resolveVars(value, { '--vgk-role-ctl-radius': '6px' })).toBe('6px');
    expect(resolveVars(value, {})).toBe('999px');
  });
});

/**
 * A knob read never sits outside a theme variable: a knob var() whose fallback is `var(--buttons-border-radius, 4px)`
 * would let a project value beat the reseller's. Every compiled knob read is checked, not only the anchor.
 */
const knobReadsOverTheme = (css: string): string[] => {
  const found: string[] = [];
  const plain = stripCssComments(css);
  // role look tokens take theme values by design (like the ground tokens), so only the other knobs are scanned
  for (const m of plain.matchAll(/var\(\s*--vgk-(?!role-)[\w-]+\s*,/gi)) {
    let depth = 0;
    let end = m.index + 4;
    for (; end < plain.length; end += 1) {
      if (plain[end] === '(') depth += 1;
      else if (plain[end] === ')' && depth-- === 0) break;
    }
    const read = plain.slice(m.index, end + 1);
    const fallback = read.slice(m[0].length);
    if ([...fallback.matchAll(/var\(\s*(--[\w-]+)/gi)].some(([, name]) => THEME_VARS.has(name))) found.push(read);
  }
  return found;
};

describe('no knob read wraps a theme variable (knob outermost over a reseller var)', () => {
  test('fixture: the scan finds a theme variable anywhere inside a knob fallback', () => {
    // fixture names built at run time: the registry gate flags any literal strict-namespace name in src
    const k = (name: string) => `--${'vgk'}-${name}`;
    const css =
      `.a { border-radius: var(${k('x')}, var(--buttons-border-radius, 4px)); }` +
      `.b { border-radius: var(--buttons-border-radius, var(${k('y')}, 4px)); }` +
      `.c { color: var(${k('z')}, calc(1px + var(--p500, red))); }`;
    expect(knobReadsOverTheme(css)).toEqual([
      `var(${k('x')}, var(--buttons-border-radius, 4px))`,
      `var(${k('z')}, calc(1px + var(--p500, red)))`,
    ]);
  });

  test('compiled CSS of every stylesheet in src', () => {
    const problems = scssEntries.flatMap((file) => knobReadsOverTheme(compileFile(file)).map((r) => `${file}: ${r}`));
    expect(problems).toEqual([]);
  });
});
