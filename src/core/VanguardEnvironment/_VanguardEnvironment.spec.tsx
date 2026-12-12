import {
  useAreRightsKnown,
  useAreRightsLoading,
  useGetRight,
  useIsRightDenied,
} from '@custom-hooks/use-account-rights';
import { useDynamicImport } from '@custom-hooks/use-dynamic-import/use-dynamic-import';
import { useFormatDateBasedOnLocale } from '@custom-hooks/use-format-date-based-on-locale';
import { useFormatNumberInLocale } from '@custom-hooks/use-format-number-in-locale';
import { useFormatNumberWithCurrency } from '@custom-hooks/use-format-number-with-currency';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetMissingEnvironmentWarning } from './missing-environment-warning';
import {
  DEFAULT_VANGUARD_ENVIRONMENT,
  useIsFeatureEnabled,
  useIsVanguardEnvironmentProvided,
  useVanguardEnvironment,
  type VanguardEnvironment,
  VanguardEnvironmentProvider,
} from './VanguardEnvironment';

const withEnvironment =
  (value: Partial<VanguardEnvironment>) =>
  ({ children }: { children?: React.ReactNode }) => (
    <VanguardEnvironmentProvider value={value}>{children}</VanguardEnvironmentProvider>
  );

describe('VanguardEnvironment', () => {
  it('has safe defaults without a provider', () => {
    const { result } = renderHook(() => useVanguardEnvironment());
    expect(result.current).toEqual(DEFAULT_VANGUARD_ENVIRONMENT);
    expect(result.current.locale).toBe('de-DE');
    expect(result.current.currency).toBe('EUR');
    expect(result.current.rights).toBeNull();
    expect(result.current.features('ANY.FLAG')).toBe(false);
  });

  it('fills what the provider leaves out and normalises the locale', () => {
    const { result } = renderHook(() => useVanguardEnvironment(), { wrapper: withEnvironment({ locale: 'en_GB' }) });
    expect(result.current.locale).toBe('en-GB');
    expect(result.current.languageCode).toBe('en');
    expect(result.current.currency).toBe('EUR');
  });

  it('lets an inner provider override single facts of the outer one', () => {
    const Outer = withEnvironment({ locale: 'fr-FR', currency: 'CHF' });
    const wrapper = ({ children }: { children?: React.ReactNode }) => (
      <Outer>
        <VanguardEnvironmentProvider value={{ currency: 'USD' }}>{children}</VanguardEnvironmentProvider>
      </Outer>
    );
    const { result } = renderHook(() => useVanguardEnvironment(), { wrapper });
    expect(result.current.locale).toBe('fr-FR');
    expect(result.current.currency).toBe('USD');
  });

  it('answers feature flags from the provider', () => {
    const features = (key: string) => key === 'AI.AGENT.DESIGNLANGUAGE';
    const { result } = renderHook(
      () => [useIsFeatureEnabled('AI.AGENT.DESIGNLANGUAGE'), useIsFeatureEnabled('OTHER')] as const,
      { wrapper: withEnvironment({ features }) },
    );
    expect(result.current).toEqual([true, false]);
  });

  it('tells whether a provider is mounted, also one that sets nothing', () => {
    expect(renderHook(() => useIsVanguardEnvironmentProvided()).result.current).toBe(false);
    const { result } = renderHook(() => useIsVanguardEnvironmentProvided(), { wrapper: withEnvironment({}) });
    expect(result.current).toBe(true);
  });
});

describe('account rights (rc-webapp use-account-rights semantics)', () => {
  it('knows no rights without a provider: not granted, not denied, not known', () => {
    const { result } = renderHook(() => [useGetRight('edit'), useIsRightDenied('edit'), useAreRightsKnown()]);
    expect(result.current).toEqual([false, false, false]);
  });

  it('grants, denies and stays neutral on a missing key', () => {
    const { result } = renderHook(
      () => [
        useGetRight('edit'),
        useIsRightDenied('edit'),
        useGetRight('delete'),
        useIsRightDenied('delete'),
        useIsRightDenied('missing'),
        useAreRightsKnown(),
      ],
      { wrapper: withEnvironment({ rights: { edit: true, delete: false } }) },
    );
    expect(result.current).toEqual([true, false, false, true, false, true]);
  });

  it('rightsLoading: false by default, the host value when given, inherited by nested providers', () => {
    expect(renderHook(() => useAreRightsLoading()).result.current).toBe(false);
    const loading = withEnvironment({ rights: null, rightsLoading: true });
    expect(renderHook(() => [useAreRightsLoading(), useAreRightsKnown()], { wrapper: loading }).result.current).toEqual(
      [true, false],
    );
    const nested = ({ children }: { children?: React.ReactNode }) => (
      <VanguardEnvironmentProvider value={{ rightsLoading: true }}>
        <VanguardEnvironmentProvider value={{ locale: 'en-US' }}>{children}</VanguardEnvironmentProvider>
      </VanguardEnvironmentProvider>
    );
    expect(renderHook(() => useAreRightsLoading(), { wrapper: nested }).result.current).toBe(true);
  });
});

describe('useFormatDateBasedOnLocale (rc-webapp signature, locale from the environment)', () => {
  it('formats a Date in the environment locale', () => {
    const { result } = renderHook(() => useFormatDateBasedOnLocale(), {
      wrapper: withEnvironment({ locale: 'de_DE' }),
    });
    const date = new Date(2026, 11, 11, 14, 30);
    expect(result.current(date, 'date')).toBe('11.12.2026');
    expect(result.current(date, 'time')).toBe('14:30');
  });

  it('formats a Date made before the host swaps its constructor', () => {
    const RealDate = globalThis.Date;
    const input = new RealDate(Date.UTC(2001, 11, 11, 14, 30));
    const { result } = renderHook(() => useFormatDateBasedOnLocale(), {
      wrapper: withEnvironment({ locale: 'de_DE', timeZone: 'UTC' }),
    });
    vi.stubGlobal('Date', class FrozenDate extends RealDate {});
    try {
      expect(result.current(input, 'date')).toBe('11.12.2001');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('reads a date-only string as local midnight, like moment(value)', () => {
    const { result } = renderHook(() => useFormatDateBasedOnLocale());
    expect(result.current('2026-03-01', 'date')).toBe('01.03.2026');
  });

  it('reads a zone-less date-time as local time, and as UTC with parseUtcToLocal', () => {
    const { result } = renderHook(() => useFormatDateBasedOnLocale());
    expect(result.current('2026-03-01T10:15:00', 'time')).toBe('10:15');
    expect(result.current('2026-03-01T10:15:00', 'time', true, 'UTC')).toBe('10:15');
    expect(result.current('2026-03-01T10:15:00', 'time', true, 'Europe/Berlin')).toBe('11:15');
    expect(result.current('2026-03-01T10:15:00Z', 'time', false, 'UTC')).toBe('10:15');
  });

  it('falls back to now for an invalid value, like rc-webapp', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 2, 9, 0));
    const { result } = renderHook(() => useFormatDateBasedOnLocale());
    expect(result.current('not a date', 'date')).toBe('02.01.2026');
    expect(result.current(undefined, 'date')).toBe('02.01.2026');
    vi.useRealTimers();
  });

  // R1 finding 8: moment rejects out-of-range ISO parts instead of rolling them over (table read from moment 2.x).
  it.each([
    '2026-02-30',
    '2026-02-29',
    '2026-04-31',
    '2026-13-01',
    '2026-00-10',
    '2026-01-00',
    '2026-01-01T24:00:01',
    '2026-01-01T23:60',
    '2026-01-01T23:59:60',
    '2026-01-01T25:00',
  ])('falls back to now for the out-of-range ISO value %s, like moment', (value) => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date(2026, 5, 15, 9, 0));
      const { result } = renderHook(() => useFormatDateBasedOnLocale());
      expect(result.current(value, 'date')).toBe('15.06.2026');
      expect(result.current(value, 'date', true)).toBe('15.06.2026');
    } finally {
      vi.useRealTimers();
    }
  });

  it('accepts what moment accepts: a leap day and 24:00 as the next midnight', () => {
    const { result } = renderHook(() => useFormatDateBasedOnLocale());
    expect(result.current('2024-02-29', 'date')).toBe('29.02.2024');
    expect(result.current('2026-01-01T24:00:00', 'date')).toBe('02.01.2026');
  });
});

describe('number formatting from the environment', () => {
  it('useFormatNumberInLocale writes German by default and the provider locale otherwise', () => {
    const { result: de } = renderHook(() => useFormatNumberInLocale());
    expect(de.current.format(1284)).toBe('1.284');
    expect(de.current.locale).toBe('de-DE');
    const { result: en } = renderHook(() => useFormatNumberInLocale(), {
      wrapper: withEnvironment({ locale: 'en_GB' }),
    });
    expect(en.current.format(1284)).toBe('1,284');
    expect(en.current.abbreviate(1284)).toBe('1.3K');
  });

  it('useFormatNumberWithCurrency() without arguments reads locale and currency from the environment', () => {
    const { result } = renderHook(() => useFormatNumberWithCurrency(), {
      wrapper: withEnvironment({ locale: 'en-US', currency: 'USD' }),
    });
    expect(result.current(12.5)).toBe(
      new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(12.5),
    );
  });

  it('useFormatNumberWithCurrency(locale, currency) keeps its explicit arguments over the environment', () => {
    const explicit = renderHook(() => useFormatNumberWithCurrency('de-DE', 'EUR'), {
      wrapper: withEnvironment({ locale: 'en-US', currency: 'USD' }),
    });
    const bare = renderHook(() => useFormatNumberWithCurrency('de-DE', 'EUR'));
    expect(explicit.result.current(12.5)).toBe(bare.result.current(12.5));
  });
});

describe('useDynamicImport asks the environment for assets Vanguard does not ship', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('resolves a missing asset through resolveAsset', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const resolveAsset = vi.fn(async (name: string) => `https://cdn.example/${name}`);
    const { result } = renderHook(() => useDynamicImport('reputation/not-in-vanguard.svg'), {
      wrapper: withEnvironment({ resolveAsset }),
    });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(resolveAsset).toHaveBeenCalledWith('reputation/not-in-vanguard.svg');
    expect(result.current.SvgIcon).toBe('https://cdn.example/reputation/not-in-vanguard.svg');
    expect(result.current.error).toBeNull();
  });

  it('keeps the not-found error without resolveAsset', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { result } = renderHook(() => useDynamicImport('reputation/also-not-in-vanguard.svg'));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error?.message).toBe('Asset not found');
    expect(error).toHaveBeenCalled();
  });
});

// Watchdog decision (R1 note): keep the de/EUR defaults, but tell a development build once that no provider is mounted.
describe('formatting without a VanguardEnvironmentProvider', () => {
  const run = (nodeEnv: string, wrapper?: ({ children }: { children?: React.ReactNode }) => React.ReactElement) => {
    vi.stubEnv('NODE_ENV', nodeEnv);
    resetMissingEnvironmentWarning();
    const warn = vi.spyOn(globalThis.console, 'warn').mockImplementation(() => undefined);
    try {
      renderHook(() => useFormatNumberInLocale(), { wrapper });
      renderHook(() => useFormatDateBasedOnLocale(), { wrapper });
      renderHook(() => useFormatNumberWithCurrency(), { wrapper });
      return warn.mock.calls.map(([message]) => String(message));
    } finally {
      warn.mockRestore();
      vi.unstubAllEnvs();
    }
  };

  it('warns once in a development build and keeps formatting with the defaults', () => {
    const messages = run('development');
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain('VanguardEnvironmentProvider');
    expect(messages[0]).toContain(DEFAULT_VANGUARD_ENVIRONMENT.locale);
  });

  // R1 review 8 finding 6: warn only about a default that is used, and keep the one warning for that case.
  it('does not warn for explicit arguments, and names only the defaults the hook used', () => {
    vi.stubEnv('NODE_ENV', 'development');
    resetMissingEnvironmentWarning();
    const warn = vi.spyOn(globalThis.console, 'warn').mockImplementation(() => undefined);
    try {
      renderHook(() => useFormatNumberWithCurrency('en-US', 'USD'));
      expect(warn).not.toHaveBeenCalled();
      renderHook(() => useFormatNumberInLocale());
      expect(warn).toHaveBeenCalledTimes(1);
      const message = String(warn.mock.calls[0][0]);
      expect(message).toContain(`locale ${DEFAULT_VANGUARD_ENVIRONMENT.locale}`);
      expect(message).not.toContain(DEFAULT_VANGUARD_ENVIRONMENT.currency);
    } finally {
      warn.mockRestore();
      vi.unstubAllEnvs();
    }
  });

  it('stays silent under a provider, in production and in tests', () => {
    expect(run('development', withEnvironment({ locale: 'en_US' }))).toEqual([]);
    expect(run('production')).toEqual([]);
    expect(run('test')).toEqual([]);
  });
});
