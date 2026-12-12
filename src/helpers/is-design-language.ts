import { useContext, useSyncExternalStore } from 'react';
import { VANGUARD_PRESET_SWITCH } from '../vanguard-config/knobs.generated';
import { VanguardConfigContext } from '../vanguard-config/vanguard-config-context-value';

/**
 * The DOM-only part of rc-webapp's src/helpers/is-design-language.ts (names and behaviour unchanged), for components
 * moved into Vanguard `common`. The decision itself (feature flag AI.AGENT.DESIGNLANGUAGE and ado mode, then
 * `setDesignLanguageBodyAttributes`) reads the store and the agents package and stays in rc-webapp: Vanguard only
 * follows the body attribute rc-webapp sets.
 */

/** The body attribute every rule of rc-webapp's design-language-global.scss is scoped under. */
export const DESIGN_LANGUAGE_BODY_ATTRIBUTE = 'data-design-language';

const DARK_SCHEME_MEDIA_QUERY = '(prefers-color-scheme: dark)';

/**
 * True when the page renders dark: the owner chose Dark, or System on a dark OS (rc-webapp writes the choice to
 * `<html data-color-scheme>`).
 */
export const isDarkColorScheme = (): boolean => {
  if (typeof document === 'undefined') {
    return false;
  }
  const colorScheme = document.documentElement.dataset.colorScheme;
  if (colorScheme === 'dark') {
    return true;
  }
  return colorScheme === 'system' && window.matchMedia?.(DARK_SCHEME_MEDIA_QUERY).matches === true;
};

const subscribeToColorScheme = (onChange: () => void): (() => void) => {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-color-scheme'] });
  const darkSchemeMediaQuery = window.matchMedia?.(DARK_SCHEME_MEDIA_QUERY);
  darkSchemeMediaQuery?.addEventListener?.('change', onChange);
  return () => {
    observer.disconnect();
    darkSchemeMediaQuery?.removeEventListener?.('change', onChange);
  };
};

const subscribeToNoSchemeChanges = () => () => undefined;
const lightSchemeSnapshot = () => false;

/** The live dark/light state of the page. A disabled subscription gives a stable light snapshot. */
export const useIsDarkColorScheme = (enabled = true): boolean =>
  useSyncExternalStore(
    enabled ? subscribeToColorScheme : subscribeToNoSchemeChanges,
    enabled ? isDarkColorScheme : lightSchemeSnapshot,
    lightSchemeSnapshot,
  );

/** The design language decision: the flag AND ado mode, and never in dark mode. */
export const isDesignLanguageOn = (
  hasDesignLanguageFlag: boolean,
  adoMode: boolean,
  darkColorScheme: boolean,
): boolean => hasDesignLanguageFlag && adoMode && !darkColorScheme;

const isDesignLanguageAttributeSet = (): boolean =>
  typeof document !== 'undefined' && document.body?.hasAttribute(DESIGN_LANGUAGE_BODY_ATTRIBUTE) === true;

const isDefaultVanguardLook = (): boolean =>
  typeof document !== 'undefined' &&
  document.body?.getAttribute(DESIGN_LANGUAGE_BODY_ATTRIBUTE) === VANGUARD_PRESET_SWITCH.values.default;

const subscribeToDesignLanguageAttribute = (onChange: () => void): (() => void) => {
  const observer = new MutationObserver(onChange);
  observer.observe(document.body, { attributes: true, attributeFilter: [DESIGN_LANGUAGE_BODY_ATTRIBUTE] });
  return () => observer.disconnect();
};

/**
 * Whether the design language is on for the page: the body attribute rc-webapp's CustomerLayout sets. Components that
 * change markup for the design language (not only styles) read this, so the one attribute switches everything.
 */
export const useHasDesignLanguageAttribute = (): boolean => {
  // server render and hydration: the configured preset decides (no config = classic = false) (R1-10 F5)
  // every look but the absent one (classic) keeps the design-language structure (default = DL structure + shadcn values)
  const serverOn = useContext(VanguardConfigContext).preset !== VANGUARD_PRESET_SWITCH.absent;
  return useSyncExternalStore(subscribeToDesignLanguageAttribute, isDesignLanguageAttributeSet, () => serverOn);
};

/** Whether the page has Vanguard's default appearance, including before hydration. */
export const useIsDefaultVanguardLook = (): boolean => {
  const serverDefault = useContext(VanguardConfigContext).preset === 'default';
  return useSyncExternalStore(subscribeToDesignLanguageAttribute, isDefaultVanguardLook, () => serverDefault);
};
