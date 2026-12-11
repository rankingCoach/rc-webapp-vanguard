/**
 * FN: roundNumber
 * ---------------------------------------------------------------------------------------------------------------------
 */
export const roundNumber = (toConvert: string | number, places: number = 2): string => {
  if (typeof toConvert === 'number') {
    toConvert = String(toConvert);
  }

  const converted = parseFloat(toConvert);

  if (isNaN(converted)) {
    return toConvert;
  }

  return converted.toFixed(places);
};

/**
 * FN: abbreviateNumber
 * ---------------------------------------------------------------------------------------------------------------------
 */
export function abbreviateNumber(number: number, decPlaces: number = 1): string {
  // 2 decimal places => 100, 3 => 1000, etc
  decPlaces = 10 ** decPlaces;

  // Enumerate number abbreviations
  const abbrev = ['K', 'M', 'B', 'T'];
  let response = '';

  // Go through the array backwards, so we do the largest first
  for (let i = abbrev.length - 1; i >= 0; i--) {
    // Convert array index to "1000", "1000000", etc
    const size = 10 ** ((i + 1) * 3);

    // If the number is bigger or equal do the abbreviation
    if (size <= number) {
      // Here, we multiply by decPlaces, round, and then divide by decPlaces.
      // This gives us nice rounding to a particular decimal place.
      number = Math.round((number * decPlaces) / size) / decPlaces;

      // Handle special case where we round up to the next abbreviation
      if (number == 1000 && i < abbrev.length - 1) {
        number = 1;
        i++;
      }

      // Add the letter for the abbreviation
      response = number + abbrev[i];
      return response;
    }
  }

  response += number;
  return response;
}

const FALLBACK_NUMBER_LOCALE = 'de-DE';

const createNumberFormat = (locale: string, options: Intl.NumberFormatOptions): Intl.NumberFormat => {
  try {
    return new Intl.NumberFormat(locale, options);
  } catch {
    return new Intl.NumberFormat(FALLBACK_NUMBER_LOCALE, options);
  }
};

/**
 * FN: abbreviateNumberInLocale
 * ---------------------------------------------------------------------------------------------------------------------
 * The locale-aware sibling of `abbreviateNumber` (design language, SWP-14 … 16): the short form the locale itself
 * writes, from `Intl.NumberFormat` compact notation ("1.3K" in English, "1,5 Mio." in German). Where the locale has no
 * short form for the size (German writes thousands in full) the number is written in full with the locale's grouping
 * ("1.284"), never the ungrouped "1284" that German compact notation returns. `locale` is a BCP 47 tag ("de-DE"); an
 * unknown tag falls back to German.
 */
export const abbreviateNumberInLocale = (value: number, locale: string, maximumFractionDigits: number = 1): string => {
  const compactFormat = createNumberFormat(locale, { notation: 'compact', maximumFractionDigits });
  const compactParts = compactFormat.formatToParts(value);
  if (compactParts.some((part) => part.type === 'compact')) {
    return compactFormat.format(value);
  }

  return formatNumberInLocale(value, locale, maximumFractionDigits);
};

/**
 * FN: formatNumberInLocale
 * ---------------------------------------------------------------------------------------------------------------------
 * A number written in full with the locale's grouping and decimal sign ("1.284", "8,6"); for totals and shares.
 * `minimumFractionDigits` keeps decimals a whole number would drop: a star average is always one decimal ("4,0").
 */
export const formatNumberInLocale = (
  value: number,
  locale: string,
  maximumFractionDigits: number = 1,
  minimumFractionDigits: number = 0,
): string => {
  return createNumberFormat(locale, { maximumFractionDigits, minimumFractionDigits }).format(value);
};

/**
 * FN: formatChangeInLocale
 * ---------------------------------------------------------------------------------------------------------------------
 * The change against a previous period as a whole percentage with its sign, in the locale ("+14 %", "-3 %", "0 %").
 * Undefined without a previous value (none, or 0: no base to compare with).
 */
export const formatChangeInLocale = (
  current: number,
  previous: number | undefined,
  locale: string,
): string | undefined => {
  if (!previous) {
    return undefined;
  }

  return createNumberFormat(locale, { style: 'percent', maximumFractionDigits: 0, signDisplay: 'exceptZero' }).format(
    (current - previous) / previous,
  );
};
