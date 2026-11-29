import { createTheme, ThemeProvider } from '@mui/material/styles';
import React from 'react';
import { VanguardThemeProvider } from '../core/VanguardThemeProvider/VanguardThemeProvider';

/**
 * Test-side only (MUI stays a devDependency for the frozen MUI references). Since the MUI removal (owner decision
 * 2026-11-29) VanguardThemeProvider selects the Vanguard typography only; the MUI references in parity specs and
 * stories still need the theme the provider used to feed MUI (16px base, 1rem = 16px, no uppercase buttons). This
 * wraps both: the product provider for the own side, the same MUI theme for the reference side.
 */
export const vanguardReferenceMuiTheme = createTheme({
  typography: {
    fontSize: 16,
    htmlFontSize: 16,
    button: { textTransform: 'none' },
  },
});

export const VanguardReferenceThemeProvider = ({ children }: { children?: React.ReactNode }) => (
  <ThemeProvider theme={vanguardReferenceMuiTheme}>
    <VanguardThemeProvider>{children}</VanguardThemeProvider>
  </ThemeProvider>
);
