import React, { createContext, useContext, useMemo } from 'react';

/**
 * The ambient facts of the host app that Vanguard `common` components need and must not read from a store: locale,
 * currency, account rights, feature flags, Google Maps settings and assets Vanguard does not ship (5.0 foundations,
 * v5/design/g1-foundations.md). The host fills it from its own state in one thin provider; without a provider every
 * fact has a safe default, so components render in Storybook, tests and the WordPress bundle unchanged.
 *
 * Decisions of a page (hrefs, handlers, data) stay props; only facts that are the same for the whole app live here.
 */
export interface VanguardEnvironment {
  /** BCP 47 tag ('de-DE'); an underscore form ('de_DE') is accepted and normalised. */
  locale: string;
  /** ISO 4217 code ('EUR'). */
  currency: string;
  /** ISO 639-1 language ('de'); defaults to the locale's language. */
  languageCode: string;
  /** IANA zone used when a formatter is not given one; undefined = the browser's. */
  timeZone?: string;
  /** The account's rights by key; null or undefined = not answered yet (nothing granted, nothing denied). */
  rights: Readonly<Record<string, boolean | undefined>> | null;
  /**
   * True while the host is still fetching the rights (`rights` is not answered yet); default false. Set it: without it
   * `PermissionNotice` takes empty rights for a failed request and shows until they arrive.
   */
  rightsLoading?: boolean;
  /** Feature flag lookup; unknown flags are off. */
  features: (key: string) => boolean;
  /**
   * Google Maps loader settings; apiKey undefined = the loader's own default. `mapId`: the cloud map id for maps that
   * use one (advanced markers); undefined = no map id (the component's style theme applies).
   */
  googleMaps: { apiKey?: string; languageCode?: string; mapId?: string };
  /** URL of an asset Vanguard does not ship (`useDynamicImport` asks it on a miss); undefined = not found. */
  resolveAsset?: (assetName: string) => Promise<string | undefined> | string | undefined;
}

const noFeatures = (): boolean => false;

export const DEFAULT_VANGUARD_ENVIRONMENT: VanguardEnvironment = Object.freeze({
  locale: 'de-DE',
  currency: 'EUR',
  languageCode: 'de',
  timeZone: undefined,
  rights: null,
  rightsLoading: false,
  features: noFeatures,
  googleMaps: Object.freeze({}),
  resolveAsset: undefined,
});

/** 'de_DE' → 'de-DE'; empty → undefined. */
export const normaliseLocale = (locale?: string | null): string | undefined =>
  locale ? locale.replace(/_/g, '-') : undefined;

const VanguardEnvironmentContext = createContext<VanguardEnvironment>(DEFAULT_VANGUARD_ENVIRONMENT);

export interface VanguardEnvironmentProviderProps {
  /** Facts to set; anything left out (or undefined) comes from the enclosing provider, else the defaults. */
  value: Partial<VanguardEnvironment>;
  children?: React.ReactNode;
}

const merge = (outer: VanguardEnvironment, inner: Partial<VanguardEnvironment>): VanguardEnvironment => {
  const defined = Object.fromEntries(
    Object.entries(inner).filter(([, value]) => value !== undefined),
  ) as Partial<VanguardEnvironment>;
  const locale = normaliseLocale(defined.locale) ?? outer.locale;
  const languageCode =
    defined.languageCode ?? (defined.locale !== undefined ? locale.split('-')[0] : undefined) ?? outer.languageCode;
  return { ...outer, ...defined, locale, languageCode };
};

/**
 * Provides the environment to everything below it. Mount it once at the app root (and in every separately mounted
 * React root), inside VanguardThemeProvider. Nested providers override single facts of the outer one.
 */
export const VanguardEnvironmentProvider = ({ value, children }: VanguardEnvironmentProviderProps) => {
  const outer = useContext(VanguardEnvironmentContext);
  const { locale, currency, languageCode, timeZone, rights, rightsLoading, features, googleMaps, resolveAsset } = value;
  // Memoised on the facts, not on the object: hosts often pass a fresh object literal every render.
  const merged = useMemo(
    () =>
      merge(outer, {
        locale,
        currency,
        languageCode,
        timeZone,
        rights,
        rightsLoading,
        features,
        googleMaps,
        resolveAsset,
      }),
    [outer, locale, currency, languageCode, timeZone, rights, rightsLoading, features, googleMaps, resolveAsset],
  );
  return <VanguardEnvironmentContext.Provider value={merged}>{children}</VanguardEnvironmentContext.Provider>;
};

/** The current environment, defaults filled in; works without a provider. */
export const useVanguardEnvironment = (): VanguardEnvironment => useContext(VanguardEnvironmentContext);

/** Whether a VanguardEnvironmentProvider is mounted (a provider always holds a merged copy, never the defaults object). */
export const useIsVanguardEnvironmentProvided = (): boolean =>
  useVanguardEnvironment() !== DEFAULT_VANGUARD_ENVIRONMENT;

/** Whether a feature flag is on (rc-webapp: `useGetFeatureByKey(key).available === true`). */
export const useIsFeatureEnabled = (key: string): boolean => useVanguardEnvironment().features(key) === true;
