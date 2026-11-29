import React from 'react';
import { VanguardTypographyContext } from '../../primitives/react/typography-context';
import type { VanguardStore } from '../_internal/store-contract';
import { VanguardStoreProvider } from '../VanguardStoreProvider/VanguardStoreProvider';

export interface VanguardThemeProviderProps {
  children?: React.ReactNode;
  /**
   * The consumer's store (anything with `getState`, `subscribe`, `dispatch`; a Redux store fits). Form setters that
   * return an action are dispatched to it. Optional; same as wrapping the children in `VanguardStoreProvider`.
   */
  store?: VanguardStore | null;
}

/**
 * Wrap the app root (and every separately mounted React root) once so Vanguard components use Vanguard typography.
 * It used to feed a theme (16px base, no uppercase buttons) to Vanguard's bundled MUI; MUI is no longer shipped (owner
 * decision 2026-11-29), so only the typography selection remains, plus the optional store for the form binding
 * (Redux removal, Option A).
 */
export const VanguardThemeProvider = (props: VanguardThemeProviderProps) => {
  const content = (
    <VanguardTypographyContext.Provider value="vanguard">{props.children}</VanguardTypographyContext.Provider>
  );
  return props.store === undefined ? (
    content
  ) : (
    <VanguardStoreProvider store={props.store}>{content}</VanguardStoreProvider>
  );
};
