import { formatNumberWithCurrency, NumberCurrencyFormat } from '@helpers/format-number-with-currency';
import { useFormattingEnvironment } from '@vanguard/VanguardEnvironment/missing-environment-warning';

/**
 * Formats amounts in a locale and currency.
 * 1. `useFormatNumberWithCurrency(locale, currencyISO)`: the given values, exactly as before (also when they are empty).
 * 2. `useFormatNumberWithCurrency()`: rc-webapp's no-argument form; locale and currency from the VanguardEnvironment
 *    (rc-webapp read them from `state.Location`).
 */
export function useFormatNumberWithCurrency(
  ...args: [] | [locale: string | null | undefined, currencyISO: string | null | undefined]
): (value?: number, config?: NumberCurrencyFormat, returnCurrency?: boolean) => string {
  const environment = useFormattingEnvironment(
    'useFormatNumberWithCurrency',
    args.length === 0 ? ['locale', 'currency'] : [],
  );
  const [locale, currencyISO] = args.length === 0 ? [environment.locale, environment.currency] : args;

  const formattedLocale = locale ? (locale.includes('_') ? locale.replace('_', '-') : locale) : undefined;
  // Passed through as given (also null), as before the no-argument form existed.
  const currency = currencyISO as string | undefined;

  return (value, config, returnCurrency: boolean = false) => {
    return !returnCurrency
      ? formatNumberWithCurrency(value, { currency, locale: formattedLocale, ...config })
      : formatNumberWithCurrency(value, {
          currency,
          locale: formattedLocale,
          ...config,
        }).replace(/\d+(?:,\d+)?(?:\.\d+)?/g, '');
  };
}
