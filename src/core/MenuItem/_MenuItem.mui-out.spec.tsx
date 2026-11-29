import '@testing-library/jest-dom/vitest';

import { MenuItem } from '@vanguard/MenuItem/MenuItem';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { render, screen } from '../../../test-utils/test-utils';
import { MenuList } from '../../primitives/react/Menu/MenuList';
import { resetIgnoredMuiPropWarnings } from '../_internal/warn-ignored-mui-props';

/**
 * MUI out (owner decision 2026-11-29, rule decided-by-watchdog): MenuItem has no MUI route any more. Real uses
 * (rc-webapp 3018e8d / origin/master: AccountNavMenu, MediaItemActionsMenu; Vanguard: TableToolbar, SearchableSelect)
 * are all inside an own-core host and pass modelled props only; rc-wordpress does not use MenuItem. Outside a host
 * (0 real uses) it now renders the own option too. MUI-only props stay in the types and are ignored with one dev warning.
 */
const IGNORED: Record<string, unknown> = {
  classes: { root: 'from-classes' },
  focusVisibleClassName: 'from-focus-visible',
  disableRipple: true,
  disableTouchRipple: true,
  focusRipple: true,
  TouchRippleProps: { center: true },
  component: 'div',
  autoFocus: true,
};

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  resetIgnoredMuiPropWarnings();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => warn.mockRestore());

const warnedFor = (prop: string) =>
  warn.mock.calls.filter(([m]) =>
    new RegExp(`^Vanguard MenuItem: ignored MUI-only prop\\(s\\) (.*, )?${prop}(,|\\.)`).test(String(m)),
  ).length;

describe('MenuItem without MUI', () => {
  it('the MUI fallback module is gone', () => {
    expect(Object.keys(import.meta.glob('./MuiMenuItemFallback.tsx'))).toEqual([]);
  });

  it('standalone (outside any menu host) renders the own option synchronously, without throwing', () => {
    render(<MenuItem testId="solo">{'Solo'}</MenuItem>);
    const item = screen.getByTestId('solo');
    expect(item.tagName).toBe('LI');
    expect(item).toHaveAttribute('data-vg-core');
    expect(item).toHaveAttribute('role', 'menuitem');
    expect(item).toHaveTextContent('Solo');
  });

  for (const [name, value] of Object.entries(IGNORED)) {
    it(`${name}: ignored with one dev warning; the own option still renders`, () => {
      const props = { testId: 'item', [name]: value } as React.ComponentProps<typeof MenuItem>;
      const { rerender } = render(
        <MenuList>
          <MenuItem {...props}>{'Item'}</MenuItem>
        </MenuList>,
      );
      rerender(
        <MenuList>
          <MenuItem {...props}>{'Item'}</MenuItem>
        </MenuList>,
      );
      const item = screen.getByTestId('item');
      expect(item.tagName).toBe('LI');
      expect(item).toHaveAttribute('data-vg-core');
      for (const cls of ['from-classes', 'from-focus-visible']) expect(item).not.toHaveClass(cls);
      expect(warnedFor(name)).toBe(1);
    });
  }

  it('modelled props only (the real rc-webapp shape): no warning', () => {
    render(
      <MenuList>
        <MenuItem id="a" icon={undefined} selected useActiveIcon onClick={() => {}} className="x" testId="t">
          {'Account'}
        </MenuItem>
      </MenuList>,
    );
    expect(warn).not.toHaveBeenCalled();
  });
});
