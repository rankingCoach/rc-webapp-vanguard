import '@testing-library/jest-dom/vitest';

import React from 'react';
import { expect, test, vi, beforeAll } from 'vitest';

import { render, screen } from '../../../test-utils/test-utils';
import { AppBar } from './AppBar';
import { preloadMuiFallbacks } from '../_internal/lazy-fallback';
import { resetIgnoredMuiPropWarnings } from '../_internal/warn-ignored-mui-props';

// Renders MUI fallback routes on purpose (plan §36.5 allow-list): load them before the cases run.
beforeAll(() => preloadMuiFallbacks());

// MUI out (2026-11-29): replaces 'consumer sx arrays preserve their order after the inherited foreground default' (MUI route).
test('[MUI out] consumer sx arrays are ignored with one dev warning; color="inherit" still applies', () => {
  resetIgnoredMuiPropWarnings();
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  render(
    <AppBar color="inherit" sx={[{ color: 'rgb(11, 22, 33)' }, () => ({ color: 'rgb(44, 55, 66)' })]}>
      Title
    </AppBar>,
  );
  const banner = screen.getByRole('banner');
  expect(banner).toHaveAttribute('data-vg-core');
  expect(banner).toHaveClass('MuiAppBar-colorInherit');
  expect(getComputedStyle(banner).color).not.toBe('rgb(44, 55, 66)');
  expect(warn.mock.calls.filter(([m]) => new RegExp(`^Vanguard AppBar: ignored MUI-only prop\\(s\\) (.*, )?sx(,|\\.)`).test(String(m))).length).toBe(1);
  warn.mockRestore();
});
