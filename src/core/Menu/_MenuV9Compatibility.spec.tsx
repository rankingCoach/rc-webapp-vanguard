import '@testing-library/jest-dom/vitest';

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { afterEach, expect, test, vi, beforeAll } from 'vitest';

import { Menu } from './Menu';
import { preloadMuiFallbacks } from '../_internal/lazy-fallback';
import { resetIgnoredMuiPropWarnings } from '../_internal/warn-ignored-mui-props';

// Renders MUI fallback routes on purpose (plan §36.5 allow-list): load them before the cases run.
beforeAll(() => preloadMuiFallbacks());

const anchors: HTMLElement[] = [];
afterEach(() => anchors.splice(0).forEach((node) => { node.remove(); }));

const anchor = () => {
  const node = document.createElement('button');
  document.body.appendChild(node);
  anchors.push(node);
  node.getBoundingClientRect = () => new DOMRect(10, 10, 80, 32);
  return node;
};

const LegacyRoot = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>((props, ref) => {
  const domProps = { ...props } as React.HTMLAttributes<HTMLDivElement> & { ownerState?: unknown };
  delete domProps.ownerState;
  return <div {...domProps} ref={ref} data-testid="legacy-root" />;
});

const ExplicitRoot = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>((props, ref) => {
  const domProps = { ...props } as React.HTMLAttributes<HTMLDivElement> & { ownerState?: unknown };
  delete domProps.ownerState;
  return <div {...domProps} ref={ref} data-testid="explicit-root" />;
});


// MUI out (2026-11-29): replaced MUI-route cases assert ignore + one dev warning per key; the own menu renders.
const warnedFor = (warn: ReturnType<typeof vi.spyOn>, key: string) =>
  warn.mock.calls.filter(([m]) =>
    new RegExp(`^Vanguard Menu: ignored MUI-only prop\\(s\\) (.*, )?${key.replace(/[.()]/g, '\\$&')}(,|\\.)`).test(String(m)),
  ).length;
const spyWarn = () => {
  resetIgnoredMuiPropWarnings();
  return vi.spyOn(console, 'warn').mockImplementation(() => {});
};

// Replaces 'inherited legacy Menu components.Root and componentsProps.root still reach the root' (MUI route).
test('[MUI out] legacy components.Root / componentsProps are ignored with a dev warning; the own menu renders and takes focus', async () => {
  const warn = spyWarn();
  const trigger = anchor();
  render(
    <Menu
      open
      anchorEl={trigger}
      items={[{ children: 'One' }]}
      components={{ Root: LegacyRoot }}
      componentsProps={{ root: { title: 'legacy root props' }, backdrop: { title: 'legacy backdrop props' } }}
    />,
  );
  expect(screen.queryByTestId('legacy-root')).toBeNull();
  expect(screen.queryByTitle('legacy root props')).toBeNull();
  const root = document.querySelector('[data-slot="menu-popup"]') as HTMLElement;
  trigger.focus();
  await waitFor(() => expect(root).toContainElement(document.activeElement as HTMLElement));
  expect(screen.getByRole('menuitem', { name: 'One' })).toBeInTheDocument();
  // The legacy aliases map to a callback root slot (mui-slot-compat), which is what gets ignored.
  expect(warnedFor(warn, 'slotProps.root(function)')).toBe(1);
  warn.mockRestore();
});

// Replaces 'explicit root slots and callback slot props override inherited legacy Menu aliases' (MUI route).
test('[MUI out] explicit root slots and callback slot props are ignored with dev warnings, like the legacy aliases', () => {
  const warn = spyWarn();
  render(
    <Menu
      open
      anchorEl={anchor()}
      items={[{ children: 'One' }]}
      components={{ Root: LegacyRoot }}
      componentsProps={{ root: { title: 'legacy root props' } }}
      slots={{ root: ExplicitRoot }}
      slotProps={{ root: () => ({ title: 'explicit root props' }) }}
    />,
  );
  expect(screen.queryByTestId('legacy-root')).toBeNull();
  expect(screen.queryByTestId('explicit-root')).toBeNull();
  expect(document.querySelector('[data-slot="menu-popup"]')).not.toBeNull();
  for (const key of ['slots.root', 'slotProps.root(function)']) expect(warnedFor(warn, key)).toBeGreaterThanOrEqual(1);
  warn.mockRestore();
});

test('legacy disableEscapeKeyDown prevents the close callback without suppressing Tab close', () => {
  const onClose = vi.fn();
  render(<Menu open anchorEl={anchor()} disableEscapeKeyDown onOpenChange={(open, details) => { if (!open) onClose(details.event, details.reason); }} items={[{ children: 'One' }]} />);
  const item = screen.getByRole('menuitem', { name: 'One' });
  fireEvent.keyDown(item, { key: 'Escape' });
  expect(onClose).not.toHaveBeenCalled();
  fireEvent.keyDown(item, { key: 'Tab' });
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(onClose.mock.calls[0][1]).toBe('focus-out');
});
