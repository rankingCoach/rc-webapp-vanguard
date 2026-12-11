/**
 * English names of the languages the app offers, keyed by ISO 639-1 code. The English name doubles as its own
 * translation key, so the dropdown shows it localized wherever a value exists. Covers the active rows of the
 * `languages` table plus `tr`, which the phone agent serves without the app being translated into it — a code
 * missing here falls back to the raw code, so add a line rather than shipping a two-letter option title.
 */
export const LANGUAGE_ENGLISH_NAMES_BY_CODE: Record<string, string> = {
  cs: 'Czech',
  de: 'German',
  el: 'Greek',
  en: 'English',
  es: 'Spanish',
  fi: 'Finnish',
  fr: 'French',
  id: 'Indonesian',
  it: 'Italian',
  ja: 'Japanese',
  nl: 'Dutch',
  pl: 'Polish',
  pt: 'Portuguese',
  ro: 'Romanian',
  ru: 'Russian',
  sk: 'Slovak',
  sv: 'Swedish',
  tr: 'Turkish',
};
