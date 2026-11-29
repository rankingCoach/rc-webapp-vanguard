import '@testing-library/jest-dom/vitest';

import { createTheme, ThemeProvider } from '@mui/material/styles';
import { render, screen } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, test } from 'vitest';
import { useVanguardTypography } from '../../primitives/react/typography-context';
import { useThemeDefaultProps } from '../_internal/theme-default-props';
import { Button } from '../Button/Button';
import { VanguardThemeProvider } from './VanguardThemeProvider';

const probeProps = { label: 'L' };
const seen: unknown[] = [];
const DefaultsProbe = () => {
  seen.push(useThemeDefaultProps(probeProps, 'MuiTextField'));
  return null;
};

const TypographyProbe = () => <span data-testid="probe">{useVanguardTypography()}</span>;

describe('VanguardThemeProvider', () => {
  test('selects the Vanguard typography for its subtree (no MUI theme since the MUI removal)', () => {
    render(
      <VanguardThemeProvider>
        <TypographyProbe />
      </VanguardThemeProvider>,
    );
    expect(screen.getByTestId('probe')).toHaveTextContent('vanguard');
  });

  test('renders Vanguard components inside it', () => {
    render(
      <VanguardThemeProvider>
        <Button testId="themed-button">Save</Button>
      </VanguardThemeProvider>,
    );
    expect(screen.getByTestId('themed-button')).toBeInTheDocument();
  });

  // MUI removal (owner decision 2026-11-29): replaces _theme-default-props.differential.spec.tsx (equality with MUI
  // useThemeProps). A consumer MUI theme's component defaultProps are not applied to Vanguard props.
  test('MUI theme components.*.defaultProps are not applied by useThemeDefaultProps and do not throw', () => {
    const theme = createTheme({ components: { MuiTextField: { defaultProps: { size: 'small' } as never } } });
    seen.length = 0;
    render(
      <ThemeProvider theme={theme}>
        <DefaultsProbe />
      </ThemeProvider>,
    );
    expect(seen[0]).toBe(probeProps);
  });
});
