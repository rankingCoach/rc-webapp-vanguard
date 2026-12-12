import fs from 'node:fs';
import path from 'node:path';
import postcss from 'postcss';
import { expect, test } from 'vitest';
import { repoRoot } from '../src/vanguard-config/_spec-scss';
import baseline from '../src/vanguard-config/cobrand-role-theme-reads.generated.json';
import registry from '../src/vanguard-config/knobs.registry.json';
import { orderedRoleThemeReads } from './generate-vanguard-config.mjs';

test('the pre-F5 warning role loses its first reseller read and reversing its fallbacks changes the baseline', () => {
  const alias = '--dl-warn-theme-color';
  const warn = '--dl-warn-soft';
  const roles = new Map([
    [alias, 'rgb(var(--w500-rgb))'],
    [warn, 'color-mix(in srgb, var(--dl-warn-theme-color, var(--w500, var(--dl-warn-soft-base))) 14%, transparent)'],
  ]);
  expect(orderedRoleThemeReads(roles)[warn]).toEqual(['--w500-rgb', '--w500']);

  const preFix = new Map(roles).set(warn, 'color-mix(in srgb, var(--w500, var(--dl-warn-soft-base)) 14%, transparent)');
  expect(orderedRoleThemeReads(preFix)[warn]).toEqual(['--w500']);

  const reordered = new Map(roles).set(
    warn,
    'color-mix(in srgb, var(--w500, var(--dl-warn-theme-color)) 14%, transparent)',
  );
  expect(orderedRoleThemeReads(reordered)[warn]).toEqual(['--w500', '--w500-rgb']);
});

test.each(['vanguard-tokens.generated.css', 'vanguard-tokens.wordpress.generated.css'])(
  '%s keeps the ordered theme reads for every shared role',
  (file) => {
    const css = fs.readFileSync(path.join(repoRoot, 'src/vanguard-config', file), 'utf8');
    const { element, attribute } = registry.switch;
    const { attribute: scheme, dark, system } = registry.scheme;
    const defaults = `${element}[${attribute}]`;
    const layers = {
      default: new Map<string, string>(),
      dark: new Map<string, string>(),
      system: new Map<string, string>(),
    };
    postcss.parse(css).walkRules(({ selector, nodes }) => {
      const values =
        selector === defaults
          ? layers.default
          : selector.includes(`[${scheme}='${dark}']`)
            ? layers.dark
            : selector.includes(`[${scheme}='${system}']`)
              ? layers.system
              : undefined;
      if (!values) return;
      for (const node of nodes)
        if (node.type === 'decl' && node.prop.startsWith('--')) values.set(node.prop, node.value);
    });
    expect(orderedRoleThemeReads(layers.default)).toEqual(baseline.default);
    const darkBaseline = { ...baseline.default, ...baseline.dark };
    for (const layer of [layers.dark, layers.system]) {
      expect(orderedRoleThemeReads(new Map([...layers.default, ...layer]))).toEqual(darkBaseline);
    }
  },
);
