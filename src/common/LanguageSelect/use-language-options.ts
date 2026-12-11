import { LANGUAGE_ENGLISH_NAMES_BY_CODE } from '@common/LanguageSelect/data';
import { translationService } from '@services/translation.service';
import { SelectOptionProp } from '@vanguard/Select/Select';
import { useMemo } from 'react';

/**
 * Which languages the select offers — the context the caller knows and the component does not.
 *
 * `supportedLanguageCodes`: a plain ISO 639-1 allow-list, offered in the given order (market order, not
 * alphabetical) and identified by the language alone; the option value is the bare code.
 *
 * `projectLocales`: the country+language pairs of `GET /presence/locations/{id}/locales`, so the same language
 * appears once per country it is served in; the option value is the composite `"{countryId} {languageCode}"`
 * the locale-consuming endpoints expect, and each option carries its country flag.
 */
/** The fields read from rc-webapp's `Locale` model (structural, so the model is assignable). */
export type ProjectLocale = {
  objectType?: string | null;
  countryId?: number | null;
  languageCode?: string | null;
  countryShortCode?: string | null;
  country?: { objectType?: string | null; name?: string | null } | null;
};

export type LanguageOptionsContext =
  | { supportedLanguageCodes: readonly string[] }
  | { projectLocales: readonly ProjectLocale[] };

export type LanguageOption = SelectOptionProp & {
  /** ISO 3166-1 alpha-2 code the flag adornment is drawn from; empty for a language without a country. */
  countryShortCode: string;
};

/**
 * Builds the options of a language select. Separate from `LanguageSelect` so a read-only card can resolve the
 * stored value's title through the very same list the dialog offers.
 *
 * The `key` is assigned last, as the option's own index, because Vanguard's `Select` looks the adornment up by
 * `Number(option.key)` — a key that is not the index shows another option's flag.
 */
export const useLanguageOptions = (context: LanguageOptionsContext): LanguageOption[] => {
  const supportedLanguageCodes = 'supportedLanguageCodes' in context ? context.supportedLanguageCodes : undefined;
  const projectLocales = 'projectLocales' in context ? context.projectLocales : undefined;

  return useMemo(() => {
    if (supportedLanguageCodes) {
      return supportedLanguageCodes.map((languageCode, languageCodeIndex) => ({
        key: languageCodeIndex,
        value: languageCode,
        title: LANGUAGE_ENGLISH_NAMES_BY_CODE[languageCode] ?? languageCode,
        countryShortCode: '',
      }));
    }

    return (projectLocales ?? [])
      .map((locale) => ({
        value: `${locale.countryId?.toString()} ${locale.languageCode?.toString()}`,
        title: `${translationService.get(locale.country?.name ?? '').value} (${locale.languageCode?.toUpperCase()})`,
        countryShortCode: locale.countryShortCode ?? '',
      }))
      .sort((oneOption, otherOption) => oneOption.title.localeCompare(otherOption.title))
      .map((option, optionIndex) => ({ ...option, key: optionIndex }));
  }, [supportedLanguageCodes, projectLocales]);
};
