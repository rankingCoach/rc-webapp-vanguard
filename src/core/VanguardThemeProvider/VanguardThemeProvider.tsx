import React, { useContext, useMemo } from 'react';
import { VanguardTypographyContext } from '../../primitives/react/typography-context';
import { resolveVanguardConfig, type VanguardProjectConfig } from '../../vanguard-config/vanguard-config';
import { useVanguardPresetSwitch, VanguardConfigContext } from '../../vanguard-config/vanguard-config-context';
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
   * default props and behaviour knobs. With `preset` it sets the DOM switch the token CSS reads (`body[data-design-language]`);
   * without, it follows that switch as the app sets it. Omitted: the DOM is untouched and the outer config (if any) applies.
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
  // config.preset drives the DOM switch; a config without preset follows it (e.g. the app's design-language flag)
  const active = useVanguardPresetSwitch(
    config?.preset,
    config !== undefined && config.preset === undefined,
    config?.ownSwitch === true,
  );
  const resolved = useMemo(
    () => (config ? resolveVanguardConfig({ ...config, preset: active ?? undefined }) : undefined),
    [config, active],
  );

  // Always the same element tree: adding or removing `config` must not remount the children (R1-10 F4).
  const inherited = useContext(VanguardConfigContext);
  const content = (
    <VanguardConfigContext.Provider value={resolved ?? inherited}>
      <VanguardTypographyContext.Provider value="vanguard">{props.children}</VanguardTypographyContext.Provider>
    </VanguardConfigContext.Provider>
  );
  return props.store === undefined ? (
    content
  ) : (
    <VanguardStoreProvider store={props.store}>{content}</VanguardStoreProvider>
  );
};
