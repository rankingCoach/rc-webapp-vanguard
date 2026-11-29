import '@testing-library/jest-dom/vitest';

import { AppBar } from '@vanguard/AppBar/AppBar';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { render, screen } from '../../../test-utils/test-utils';
import { resetIgnoredMuiPropWarnings } from '../_internal/warn-ignored-mui-props';

/**
 * MUI out (owner decision 2026-11-29, rule decided-by-watchdog): AppBar has no MUI route any more. The one real use
 * (rc-webapp Navbar: className, position, ref, style; 3018e8d and origin/master) is own-modelled; rc-wordpress does not
 * use AppBar. MUI-only props stay in the types and are ignored with one dev warning each.
 */
const IGNORED: Record<string, unknown> = {
  sx: { color: 'red' },
  classes: { root: 'from-classes' },
  elevation: 8,
  square: false,
  variant: 'outlined',
  component: 'div',
};

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  resetIgnoredMuiPropWarnings();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => warn.mockRestore());

const warnedFor = (prop: string) =>
  warn.mock.calls.filter(([m]) =>
    new RegExp(`^Vanguard AppBar: ignored MUI-only prop\\(s\\) (.*, )?${prop}(,|\\.)`).test(String(m)),
  ).length;

describe('AppBar without MUI', () => {
  it('the MUI fallback module is gone', () => {
    expect(Object.keys(import.meta.glob('./AppBarMuiFallback.tsx'))).toEqual([]);
  });

  for (const [name, value] of Object.entries(IGNORED)) {
    it(`${name}: renders the own app bar synchronously and warns once naming the prop`, () => {
      const props = { position: 'static', [name]: value } as React.ComponentProps<typeof AppBar>;
      const { rerender } = render(<AppBar {...props}>{'Bar'}</AppBar>);
      rerender(<AppBar {...props}>{'Bar'}</AppBar>);
      const bar = screen.getByRole('banner');
      expect(bar.tagName).toBe('HEADER');
      expect(bar).toHaveAttribute('data-vg-core');
      expect(bar).not.toHaveClass('from-classes');
      expect(warnedFor(name)).toBe(1);
    });
  }

  it('the real rc-webapp shape (className, position, ref, style) is own-modelled with no warning', () => {
    const ref = React.createRef<HTMLElement>();
    render(
      <AppBar className="navbar" position="fixed" ref={ref} style={{ top: 0 }}>
        {'Bar'}
      </AppBar>,
    );
    expect(ref.current).toHaveAttribute('data-vg-core');
    expect(ref.current).toHaveClass('navbar');
    expect(warn).not.toHaveBeenCalled();
  });
});
