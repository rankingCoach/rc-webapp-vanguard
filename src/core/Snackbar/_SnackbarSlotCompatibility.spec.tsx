import { createTheme, ThemeProvider } from '@mui/material/styles';
import { render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { beforeAll, expect, test, vi } from 'vitest';
import { preloadMuiFallbacks } from '../_internal/lazy-fallback';
import type { VanguardSnackbarProps } from '../_internal/mui-legacy-props';
import { resetIgnoredMuiPropWarnings } from '../_internal/warn-ignored-mui-props';
import { Snackbar } from './Snackbar';

// Renders MUI fallback routes on purpose (plan §36.5 allow-list): load them before the cases run.
beforeAll(() => preloadMuiFallbacks());

// MUI out (2026-11-29): replaces 'themed legacy transition enter callback runs once after mapping' (MUI route).
test('[MUI out] a themed TransitionProps default no longer reaches the snackbar; it still opens', async () => {
  resetIgnoredMuiPropWarnings();
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const onEnter = vi.fn();
  const legacyThemeDefaults1: Partial<VanguardSnackbarProps> = { TransitionProps: { onEnter } };
  const theme = createTheme({ components: { MuiSnackbar: { defaultProps: legacyThemeDefaults1 } } });
  render(
    <ThemeProvider theme={theme}>
      <Snackbar open message="Theme transition" transitionDuration={0} />
    </ThemeProvider>,
  );
  await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Theme transition'));
  expect(onEnter).not.toHaveBeenCalled();
  expect(
    warn.mock.calls.filter(([m]) =>
      /^Vanguard Snackbar: ignored MUI-only prop\(s\) (.*, )?TransitionProps(,|\.)/.test(String(m)),
    ),
  ).toHaveLength(0);
  warn.mockRestore();
});
