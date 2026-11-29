import { render, screen } from '@testing-library/react';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

// MUI removal (owner decision 2026-11-29): the theme provider and the theme-default hook load neither MUI nor emotion.
vi.mock('@mui/material', () => {
  throw new Error('@mui/material imported by the theme graph');
});
vi.mock('@mui/material/styles', () => {
  throw new Error('@mui/material/styles imported by the theme graph');
});
vi.mock('@emotion/react', () => {
  throw new Error('@emotion/react imported by the theme graph');
});

import { useVanguardTypography } from '../../primitives/react/typography-context';
import { useThemeDefaultProps } from '../_internal/theme-default-props';
import { VanguardThemeProvider } from './VanguardThemeProvider';

const TypographyProbe = () => <span data-testid="typography">{String(useVanguardTypography())}</span>;

describe('VanguardThemeProvider without MUI', () => {
  it('keeps its export and props and still selects the Vanguard typography for its subtree', () => {
    render(
      <VanguardThemeProvider>
        <TypographyProbe />
      </VanguardThemeProvider>,
    );
    expect(screen.getByTestId('typography').textContent).toBe('vanguard');
  });

  it('useThemeDefaultProps returns the given props unchanged (no MUI theme to read)', () => {
    const seen: unknown[] = [];
    const props = { label: 'L', slotProps: { input: { className: 'own' } } };
    const Probe = () => {
      seen.push(useThemeDefaultProps(props, 'MuiTextField'));
      return null;
    };
    render(
      <VanguardThemeProvider>
        <Probe />
      </VanguardThemeProvider>,
    );
    expect(seen[0]).toBe(props);
  });
});
