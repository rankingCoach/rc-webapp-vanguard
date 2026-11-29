import React from 'react';
import { VanguardTypographyContext } from '../../primitives/react/typography-context';

export interface VanguardThemeProviderProps {
  children?: React.ReactNode;
}

/**
 * Wrap the app root (and every separately mounted React root) once so Vanguard components use Vanguard typography.
 * It used to feed a theme (16px base, no uppercase buttons) to Vanguard's bundled MUI; MUI is no longer shipped (owner
 * decision 2026-11-29), so only the typography selection remains. Export and props are unchanged.
 */
export const VanguardThemeProvider = (props: VanguardThemeProviderProps) => (
  <VanguardTypographyContext.Provider value="vanguard">{props.children}</VanguardTypographyContext.Provider>
);
