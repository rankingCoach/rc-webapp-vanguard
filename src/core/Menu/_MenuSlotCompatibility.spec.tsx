import '@testing-library/jest-dom/vitest';

import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { expect, test, vi, beforeAll } from 'vitest';

import { Menu } from './Menu';
import { preloadMuiFallbacks } from '../_internal/lazy-fallback';
import { resetIgnoredMuiPropWarnings } from '../_internal/warn-ignored-mui-props';

// Renders MUI fallback routes on purpose (plan §36.5 allow-list): load them before the cases run.
beforeAll(() => preloadMuiFallbacks());


// MUI out (2026-11-29): replaced MUI-route cases assert ignore + one dev warning per key; the own menu renders.
const warnedFor = (warn: ReturnType<typeof vi.spyOn>, key: string) =>
  warn.mock.calls.filter(([m]) =>
    new RegExp(`^Vanguard Menu: ignored MUI-only prop\\(s\\) (.*, )?${key.replace(/[.()]/g, '\\$&')}(,|\\.)`).test(String(m)),
  ).length;
const spyWarn = () => {
  resetIgnoredMuiPropWarnings();
  return vi.spyOn(console, 'warn').mockImplementation(() => {});
};

// Replaces 'function paper/root slots retain owner state, refs, events and enforced overlay stacking' (MUI route).
test('[MUI out] function paper/root slotProps and anchorReference are ignored with dev warnings; sizing and overlay stacking still apply', () => {
  const warn = spyWarn();
  const paperRef = React.createRef<HTMLDivElement>();
  const click = vi.fn();
  const paper = vi.fn(() => ({ ref: paperRef, onClick: click, style: { width: 123 } }));
  render(
    <Menu
      open
      anchorReference="none"
      width={240}
      slotProps={{ paper, root: () => ({ style: { opacity: 0.8, zIndex: 1 } }) }}
      items={[{ children: 'Choice' }]}
    />,
  );
  expect(paper).not.toHaveBeenCalled();
  expect(paperRef.current).toBeNull();
  fireEvent.click(screen.getByRole('menuitem'));
  expect(click).not.toHaveBeenCalled();
  expect(document.querySelector('[data-slot="menu-paper"]')).toHaveStyle({ width: '240px' });
  const root = document.querySelector('[data-slot="menu-popup"]') as HTMLElement;
  expect(root).not.toHaveStyle({ opacity: '0.8' });
  expect(Number(root.style.zIndex)).toBeGreaterThan(1);
  for (const key of ['anchorReference', 'slotProps.paper(function)', 'slotProps.root(function)'])
    expect(warnedFor(warn, key)).toBe(1);
  warn.mockRestore();
});

test('Vanguard sizing continues to replace legacy PaperProps wholesale', () => {
  render(
    <Menu
      open
      anchorReference="none"
      width={240}
      PaperProps={{ title: 'ignored legacy', style: { width: 123 } }}
      items={[{ children: 'Sized' }]}
    />,
  );
  expect(document.querySelector('.MuiMenu-paper')).toHaveStyle({ width: '240px' });
  expect(screen.queryByTitle('ignored legacy')).toBeNull();
});
