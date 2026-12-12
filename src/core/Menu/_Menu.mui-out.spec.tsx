import '@testing-library/jest-dom/vitest';

import { RtlProvider } from '@mui/system';
import { MenuItem } from '@vanguard/MenuItem/MenuItem';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { render, screen } from '../../../test-utils/test-utils';
import { resetIgnoredMuiPropWarnings } from '../_internal/warn-ignored-mui-props';
import { Menu } from './Menu';

/**
 * MUI out (owner decision 2026-11-29, rule decided-by-watchdog): Menu has no MUI route any more. Real uses (rc-webapp
 * 3018e8d / origin/master: open, anchorEl, onClose, anchorOrigin, transformOrigin, items, testId, height, width,
 * PaperProps {className}) are own-modelled; rc-wordpress does not use Menu. MUI-only props, slots and slot contents
 * stay in the types and are ignored with one dev warning; an MUI RTL context no longer routes anywhere.
 */
const IGNORED: [string, Record<string, unknown>, string][] = [
  ['transitionDuration', { transitionDuration: 0 }, 'transitionDuration'],
  ['keepMounted', { keepMounted: true }, 'keepMounted'],
  ['anchorReference', { anchorReference: 'anchorEl' }, 'anchorReference'],
  ['TransitionComponent', { TransitionComponent: React.Fragment }, 'slots.transition'],
  ['slots.paper', { slots: { paper: 'section' } }, 'slots.paper'],
  ['function slotProps.paper', { slotProps: { paper: () => ({ className: 'from-fn' }) } }, 'slotProps.paper(function)'],
  ['slotProps.backdrop', { slotProps: { backdrop: { invisible: false } } }, 'slotProps.backdrop'],
  ['MenuListProps.disablePadding', { MenuListProps: { disablePadding: true } }, 'slotProps.list.disablePadding'],
  ['PaperProps.elevation', { PaperProps: { elevation: 2 } }, 'slotProps.paper.elevation'],
];

let warn: ReturnType<typeof vi.spyOn>;
let anchor: HTMLElement;
beforeEach(() => {
  resetIgnoredMuiPropWarnings();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  anchor = document.createElement('button');
  document.body.appendChild(anchor);
});
afterEach(() => {
  warn.mockRestore();
  anchor.remove();
});

const warnedFor = (key: string) =>
  warn.mock.calls.filter(([m]) =>
    new RegExp(
      `^Vanguard Menu: ignored MUI-only prop\\(s\\) (.*, )?${key.replace(/[.()]/g, '\\$&')}(,|\\.)`,
    ).test(String(m)),
  ).length;

const ownPopup = () => document.querySelector('[data-slot="menu-popup"]');

describe('Menu without MUI', () => {
  it('the MUI fallback module is gone', () => {
    expect(Object.keys(import.meta.glob('./MuiMenuFallback.tsx'))).toEqual([]);
  });

  for (const [label, props, key] of IGNORED) {
    it(`${label}: renders the own menu synchronously and warns once`, () => {
      const ui = (
        <Menu open anchorEl={anchor} onOpenChange={() => {}} {...(props as object)}>
          <MenuItem>{'One'}</MenuItem>
        </Menu>
      );
      const { rerender } = render(ui);
      rerender(ui);
      expect(ownPopup()).not.toBeNull();
      expect(screen.getByRole('menuitem', { name: 'One' })).toHaveAttribute('data-vg-core');
      expect(document.querySelector('.from-fn')).toBeNull();
      expect(warnedFor(key)).toBe(1);
    });
  }

  it('an item rendered as another component (component="a") stays inside the own menu', () => {
    // Exercise a JavaScript caller passing the removed prop to the runtime.
    const legacyItem = React.createElement(MenuItem, { component: 'a', href: '#x' } as object, 'Link');
    render(
      <Menu open anchorEl={anchor} onOpenChange={() => {}}>
        {legacyItem}
      </Menu>,
    );
    expect(ownPopup()).not.toBeNull();
    expect(screen.getByRole('menuitem', { name: 'Link' })).toHaveAttribute('data-vg-core');
  });

  it('an MUI RTL context no longer routes: the own menu renders', () => {
    render(
      <RtlProvider value>
        <Menu open anchorEl={anchor} onOpenChange={() => {}}>
          <MenuItem>{'One'}</MenuItem>
        </Menu>
      </RtlProvider>,
    );
    expect(ownPopup()).not.toBeNull();
  });

  it('the real rc-webapp shapes (MediaItemActionsMenu: PaperProps className; AccountNavMenu: height/width) are own-modelled with no warning', () => {
    render(
      <>
        <Menu
          open
          anchorEl={anchor}
          onOpenChange={() => {}}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
          transformOrigin={{ vertical: 'top', horizontal: 'right' }}
          PaperProps={{ className: 'paper' }}
          items={[{ key: 'a', children: 'A', onClick: () => {} }]}
        />
        <Menu open anchorEl={anchor} onOpenChange={() => {}} height={200} width={280} testId="m">
          <MenuItem id="x" selected useActiveIcon onClick={() => {}}>
            {'B'}
          </MenuItem>
        </Menu>
      </>,
    );
    expect(document.querySelectorAll('[data-slot="menu-popup"]')).toHaveLength(2);
    expect(document.querySelector('.paper')).not.toBeNull();
    expect(warn).not.toHaveBeenCalled();
  });
});
