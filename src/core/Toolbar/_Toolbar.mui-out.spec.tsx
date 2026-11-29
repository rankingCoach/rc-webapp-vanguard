import '@testing-library/jest-dom/vitest';

import { Toolbar } from '@vanguard/Toolbar/Toolbar';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { render, screen } from '../../../test-utils/test-utils';
import { resetIgnoredMuiPropWarnings } from '../_internal/warn-ignored-mui-props';

/**
 * MUI out (owner decision 2026-11-29, rule decided-by-watchdog): Toolbar has no MUI route any more. The one real use
 * (rc-webapp Navbar: className; 3018e8d and origin/master) is own-modelled; rc-wordpress does not use Toolbar.
 * MUI-only props stay in the types and are ignored with one dev warning each.
 */
const IGNORED: Record<string, unknown> = {
  sx: { color: 'red' },
  classes: { root: 'from-classes' },
  component: 'nav',
};

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  resetIgnoredMuiPropWarnings();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => warn.mockRestore());

const warnedFor = (prop: string) =>
  warn.mock.calls.filter(([m]) =>
    new RegExp(`^Vanguard Toolbar: ignored MUI-only prop\\(s\\) (.*, )?${prop}(,|\\.)`).test(String(m)),
  ).length;

describe('Toolbar without MUI', () => {
  it('the MUI fallback module is gone', () => {
    expect(Object.keys(import.meta.glob('./ToolbarMuiFallback.tsx'))).toEqual([]);
  });

  for (const [name, value] of Object.entries(IGNORED)) {
    it(`${name}: renders the own toolbar synchronously and warns once naming the prop`, () => {
      const props = { 'data-testid': 'tb', [name]: value } as React.ComponentProps<typeof Toolbar>;
      const { rerender } = render(<Toolbar {...props}>{'Nav'}</Toolbar>);
      rerender(<Toolbar {...props}>{'Nav'}</Toolbar>);
      const root = screen.getByTestId('tb');
      expect(root.tagName).toBe('DIV');
      expect(root).toHaveAttribute('data-vg-core');
      expect(root).not.toHaveClass('from-classes');
      expect(warnedFor(name)).toBe(1);
    });
  }

  it('the real rc-webapp shape (className) is own-modelled with no warning', () => {
    render(<Toolbar className="toolbar" data-testid="tb">{'Nav'}</Toolbar>);
    expect(screen.getByTestId('tb')).toHaveAttribute('data-vg-core');
    expect(warn).not.toHaveBeenCalled();
  });
});
