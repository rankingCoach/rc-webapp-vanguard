import { render } from '@test-utils/test-utils';
import React, { createRef } from 'react';
import { describe, expect, it, vi, beforeAll } from 'vitest';
import { ToolbarMuiReference } from '../Toolbar/_Toolbar.mui-reference';
import { Toolbar } from '../Toolbar/Toolbar';
import { AppBarMuiReference } from './_AppBar.mui-reference';
import { AppBar } from './AppBar';
import { preloadMuiFallbacks } from '../_internal/lazy-fallback';
import { resetIgnoredMuiPropWarnings } from '../_internal/warn-ignored-mui-props';

// Renders MUI fallback routes on purpose (plan §36.5 allow-list): load them before the cases run.
beforeAll(() => preloadMuiFallbacks());

/**
 * Differential parity, jsdom: AppBar / Toolbar on the own core vs the frozen MUI implementations, per position and
 * colour, with rc-webapp's Navbar shape (ref, className, position fixed, inline style, Toolbar with className).
 * Emotion classes and own-core markers normalised; element, class order, inline style and ref target must match.
 */
type Impl = 'mui' | 'own';

const normalize = (html: string) =>
  html
    .replace(/ ?\bcss-[a-z0-9]+(-[A-Za-z0-9]+)*/g, '')
    .replace(/ class=""/g, '')
    .replace(/ data-vg-core=""/g, '')
    .replace(/ data-slot="[^"]*"/g, '');

const go = (impl: Impl, bar: Record<string, unknown>, tool: Record<string, unknown>) => {
  const A = (impl === 'mui' ? AppBarMuiReference : AppBar) as React.ElementType;
  const T = (impl === 'mui' ? ToolbarMuiReference : Toolbar) as React.ElementType;
  const ref = createRef<HTMLElement>();
  const view = render(
    <A ref={ref} {...bar}>
      <T {...tool}>{'Nav'}</T>
    </A>,
  );
  const out = { html: normalize(view.container.innerHTML), refTag: ref.current?.tagName ?? null };
  view.unmount();
  return out;
};

describe('AppBar / Toolbar own core equal MUI', () => {
  const cases: [string, Record<string, unknown>, Record<string, unknown>][] = [
    ['defaults', {}, {}],
    [
      'rc-webapp Navbar shape',
      { className: 'appBar scrolled', position: 'fixed', style: { top: 48 } },
      { className: 'toolbar' },
    ],
    ['position static', { position: 'static' }, {}],
    ['position sticky', { position: 'sticky' }, {}],
    ['position absolute', { position: 'absolute' }, {}],
    ['position relative', { position: 'relative' }, {}],
    ['color default', { color: 'default' }, {}],
    ['color transparent', { color: 'transparent' }, {}],
    ['color inherit', { color: 'inherit' }, {}],
    ['color secondary', { color: 'secondary' }, {}],
    ['Toolbar dense, no gutters', {}, { variant: 'dense', disableGutters: true }],
  ];
  for (const [name, bar, tool] of cases) {
    it(name, () => {
      expect(go('own', bar, tool)).toEqual(go('mui', bar, tool));
    });
  }
  // MUI out (2026-11-29): replaces 'routing: the modelled props render the own core; sx / component keep MUI'.
  it('[MUI out] routing: AppBar and Toolbar always render the own core (sx / component ignored with dev warnings)', () => {
    resetIgnoredMuiPropWarnings();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const own = render(
      <AppBar className="appBar" position="fixed" style={{ top: 48 }}>
        <Toolbar className="toolbar">{'Nav'}</Toolbar>
      </AppBar>,
    );
    expect(own.container.querySelector('header')?.hasAttribute('data-vg-core')).toBe(true);
    expect(own.container.querySelector('.MuiToolbar-root')?.hasAttribute('data-vg-core')).toBe(true);
    own.unmount();
    const legacyToolbarProps = { component: 'nav' };
    const mui = render(
      <AppBar sx={{ zIndex: 5 }}>
        <Toolbar {...legacyToolbarProps}>{'Nav'}</Toolbar>
      </AppBar>,
    );
    expect(mui.container.querySelector('header')?.hasAttribute('data-vg-core')).toBe(true);
    expect(mui.container.querySelector('.MuiToolbar-root')?.hasAttribute('data-vg-core')).toBe(true);
    mui.unmount();
    expect(warn.mock.calls.filter(([m]) => /^Vanguard Toolbar: ignored MUI-only prop\(s\) (.*, )?component(,|\.)/.test(String(m))).length).toBe(1);
    expect(warn.mock.calls.filter(([m]) => /^Vanguard AppBar: ignored MUI-only prop\(s\) (.*, )?sx(,|\.)/.test(String(m))).length).toBe(1);
    warn.mockRestore();
  });
});
