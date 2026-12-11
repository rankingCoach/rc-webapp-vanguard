import { abbreviateNumberInLocale, formatChangeInLocale, formatNumberInLocale } from '@helpers/round-number';
import { useFormattingEnvironment } from '@vanguard/VanguardEnvironment/missing-environment-warning';

/**
 * rc-webapp's `@custom-hooks/use-format-number-in-locale` (same signature), with the locale from the
 * VanguardEnvironment instead of `state.Location.locale`. Without a provider the numbers are German, as in rc-webapp
 * without a location.
 */
export const useFormatNumberInLocale = (): {
  abbreviate: (value: number) => string;
  format: (value: number, maximumFractionDigits?: number, minimumFractionDigits?: number) => string;
  change: (current: number, previous?: number) => string | undefined;
  locale: string;
} => {
  const { locale } = useFormattingEnvironment('useFormatNumberInLocale', ['locale']);

  return {
    abbreviate: (value) => abbreviateNumberInLocale(value, locale),
    format: (value, maximumFractionDigits = 1, minimumFractionDigits = 0) =>
      formatNumberInLocale(value, locale, maximumFractionDigits, minimumFractionDigits),
    change: (current, previous) => formatChangeInLocale(current, previous, locale),
    locale,
  };
};
