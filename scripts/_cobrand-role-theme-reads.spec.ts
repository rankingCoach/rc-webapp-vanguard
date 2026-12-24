import fs from 'node:fs';
import path from 'node:path';
import postcss from 'postcss';
import { expect, test } from 'vitest';
import { repoRoot } from '../src/vanguard-config/_spec-scss';
import baseline from '../src/vanguard-config/cobrand-role-theme-reads.generated.json';
import registry from '../src/vanguard-config/knobs.registry.json';
import { lookTokenPrefixes, orderedRoleThemeReads } from './generate-vanguard-config.mjs';

const prefixes = lookTokenPrefixes(registry);

test('the pre-F5 warning role loses its first reseller read and reversing its fallbacks changes the baseline', () => {
  const alias = '--vgk-role-warn-theme-color';
  const warn = '--vgk-role-warn-soft';
  const roles = new Map([
    [alias, 'rgb(var(--w500-rgb))'],
    [warn, 'color-mix(in srgb, var(--vgk-role-warn-theme-color, var(--w500, var(--vgk-role-warn-soft-base))) 14%, transparent)'],
  ]);
  expect(orderedRoleThemeReads(roles, prefixes)[warn]).toEqual(['--w500-rgb', '--w500']);

  const preFix = new Map(roles).set(warn, 'color-mix(in srgb, var(--w500, var(--vgk-role-warn-soft-base)) 14%, transparent)');
  expect(orderedRoleThemeReads(preFix, prefixes)[warn]).toEqual(['--w500']);

  const reordered = new Map(roles).set(
    warn,
    'color-mix(in srgb, var(--w500, var(--vgk-role-warn-theme-color)) 14%, transparent)',
  );
  expect(orderedRoleThemeReads(reordered, prefixes)[warn]).toEqual(['--w500', '--w500-rgb']);
});

/**
 * Rules per look: the design-language look is the presence rule `<element>[<attribute>]` and its scheme-scoped twins;
 * an overlay preset (registry `overlays`) is `<element>[<attribute>='<value>']` and its twins, applied on top of the
 * design-language values. The overlay's rules never feed the design-language maps (they never match its DOM).
 */
type LookLayers = { default: Map<string, string>; dark: Map<string, string>; system: Map<string, string> };
const lookLayers = (css: string): Map<string | null, LookLayers> => {
  const { element, attribute } = registry.switch;
  const { attribute: scheme, dark, system } = registry.scheme;
  const looks = new Map<string | null, LookLayers>();
  const at = (look: string | null) => {
    if (!looks.has(look)) looks.set(look, { default: new Map(), dark: new Map(), system: new Map() });
    return looks.get(look) as LookLayers;
  };
  const presence = `${element}[${attribute}]`;
  const valued = new RegExp(`^${element}\\[${attribute}=['"]([^'"]*)['"]\\]$`);
  postcss.parse(css).walkRules(({ selector, nodes }) => {
    const target = selector.trim().split(/\s+/).pop() as string;
    const look = target === presence ? null : (target.match(valued)?.[1] ?? undefined);
    if (look === undefined) return;
    const layers = at(look);
    const values = selector.includes(`[${scheme}='${dark}']`)
      ? layers.dark
      : selector.includes(`[${scheme}='${system}']`)
        ? layers.system
        : selector === target
          ? layers.default
          : undefined;
    if (!values) return;
    for (const node of nodes) if (node.type === 'decl' && node.prop.startsWith('--')) values.set(node.prop, node.value);
  });
  return looks;
};

test('fixture: overlay rules (value selector, its scheme twins) stay out of the design-language look', () => {
  const css = `body[data-design-language] { --a: 1; }
:root[data-color-scheme='dark'] body[data-design-language] { --a: 2; }
body[data-design-language='x'] { --a: 3; }
:root[data-color-scheme='dark'] body[data-design-language='x'] { --a: 4; }`;
  const looks = lookLayers(css);
  expect([...(looks.get(null)?.default ?? [])]).toEqual([['--a', '1']]);
  expect([...(looks.get(null)?.dark ?? [])]).toEqual([['--a', '2']]);
  expect([...(looks.get('x')?.default ?? [])]).toEqual([['--a', '3']]);
  expect([...(looks.get('x')?.dark ?? [])]).toEqual([['--a', '4']]);
});

const pinned = (base: LookLayers, over: LookLayers | undefined) => {
  const merged = (layer: keyof LookLayers) => new Map([...base[layer], ...(over?.[layer] ?? [])]);
  const light = merged('default');
  return {
    default: orderedRoleThemeReads(light, prefixes),
    dark: orderedRoleThemeReads(new Map([...base.default, ...base.dark, ...(over?.default ?? []), ...(over?.dark ?? [])]), prefixes),
    system: orderedRoleThemeReads(
      new Map([...base.default, ...base.system, ...(over?.default ?? []), ...(over?.system ?? [])]),
      prefixes,
    ),
  };
};

test.each(['vanguard-tokens.generated.css', 'vanguard-tokens.wordpress.generated.css'])(
  '%s keeps the ordered theme reads for every shared role, per look',
  (file) => {
    const css = fs.readFileSync(path.join(repoRoot, 'src/vanguard-config', file), 'utf8');
    const looks = lookLayers(css);
    const base = looks.get(null) as LookLayers;
    const dl = pinned(base, undefined);
    expect(dl.default).toEqual(baseline.default);
    const darkBaseline = { ...baseline.default, ...baseline.dark };
    expect(dl.dark).toEqual(darkBaseline);
    expect(dl.system).toEqual(darkBaseline);
    const overlays = (baseline as { overlays?: Record<string, { default: object; dark: object }> }).overlays ?? {};
    const values = [...looks.keys()].filter((look): look is string => look !== null);
    expect(values.sort()).toEqual(Object.keys(overlays).sort());
    for (const value of values) {
      const look = pinned(base, looks.get(value));
      const pin = overlays[value];
      expect(look.default, value).toEqual(pin.default);
      expect(look.dark, value).toEqual({ ...pin.default, ...pin.dark });
      expect(look.system, value).toEqual({ ...pin.default, ...pin.dark });
    }
  },
);
