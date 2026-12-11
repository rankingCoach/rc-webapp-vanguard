import React, { useMemo } from 'react';
import { VanguardTypographyContext } from '../../primitives/react/typography-context';
import { resolveVanguardConfig, type VanguardProjectConfig } from '../../vanguard-config/vanguard-config';
import { useVanguardPresetAttribute, VanguardConfigContext } from '../../vanguard-config/vanguard-config-context';
import type { VanguardStore } from '../_internal/store-contract';
import { VanguardStoreProvider } from '../VanguardStoreProvider/VanguardStoreProvider';

export interface VanguardThemeProviderProps {
  children?: React.ReactNode;
  /**
   * The consumer's store (anything with `getState`, `subscribe`, `dispatch`; a Redux store fits). Form setters that
   * return an action are dispatched to it. Optional; same as wrapping the children in `VanguardStoreProvider`.
   */
  store?: VanguardStore | null;
  /**
   * The project's `.vanguard` config (`defineVanguardConfig` from `@rankingcoach/vanguard/config`): preset, component
   * default props and behaviour knobs. Also sets `<html data-vg-preset>` for the token CSS. Omitted: nothing changes.
   */
  config?: VanguardProjectConfig;
}

/**
 * Wrap the app root (and every separately mounted React root) once so Vanguard components use Vanguard typography.
 * It used to feed a theme (16px base, no uppercase buttons) to Vanguard's bundled MUI; MUI is no longer shipped (owner
 * decision 2026-11-29), so only the typography selection remains, plus the optional store for the form binding
 * (Redux removal, Option A) and the optional `.vanguard` config (5.0).
 */
export const VanguardThemeProvider = (props: VanguardThemeProviderProps) => {
  const { config } = props;
  const resolved = useMemo(() => (config ? resolveVanguardConfig(config) : undefined), [config]);
  useVanguardPresetAttribute(resolved?.preset);

  const typography = (
    <VanguardTypographyContext.Provider value="vanguard">{props.children}</VanguardTypographyContext.Provider>
  );
  const content = resolved ? (
    <VanguardConfigContext.Provider value={resolved}>{typography}</VanguardConfigContext.Provider>
  ) : (
    typography
  );
  return props.store === undefined ? (
    content
  ) : (
    <VanguardStoreProvider store={props.store}>{content}</VanguardStoreProvider>
  );
};
