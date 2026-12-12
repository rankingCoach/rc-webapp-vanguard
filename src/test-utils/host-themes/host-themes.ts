import { type ContrastOptions, type ContrastReading, readContrast } from '../contrast';

/**
 * Runs a read against the mounted story under every host theme a consumer can put around Vanguard, in light and
 * dark: the same rendering, re-styled in place (like readPresetStyles), restored afterwards.
 *
 * - hostless: no host sheet; Storybook's own theming.css is disabled (the library's fallbacks).
 * - storybook: the stock Storybook theme (.storybook/theming.css), as every other story sees it.
 * - directChannelShipped: rc-webapp's Direct Channel theme as it ships ($generateDark: false); theming.css disabled.
 * - directChannelDarkEnabled: the same theme with $generateDark: true (light-dark() tokens, [data-color-scheme]).
 *
 * The two Direct Channel sheets are compiled from rc-webapp's read-only sources into ./generated/ (never committed)
 * by compile-host-themes.mjs. Without them those modes throw HostThemeUnavailableError, or are left out with
 * `skipUnavailable`. The colour scheme is switched like the Storybook toolbar does (root color-scheme +
 * data-color-scheme); body[data-design-language] stays as the story set it.
 */
type ColorScheme = 'light' | 'dark';
/** As the Storybook toolbar (.storybook/story-color-scheme.ts) and the host app switch it. */
const applyColorScheme = (scheme: ColorScheme) => {
  document.documentElement.style.colorScheme = scheme;
  document.documentElement.setAttribute('data-color-scheme', scheme);
};

export const HOST_THEMES = ['hostless', 'storybook', 'directChannelShipped', 'directChannelDarkEnabled'] as const;
export type HostTheme = (typeof HOST_THEMES)[number];
export type HostThemeKey = `${HostTheme}${'Light' | 'Dark'}`;

export class HostThemeUnavailableError extends Error {
  override name = 'HostThemeUnavailableError';
}

// Keys keep the './' prefix only for a plain folder name (a dot-folder came back as '.generated/…' and missed).
// The spec project (jsdom) blanks CSS content, so availability is the key, and an empty sheet throws at run time.
const generated = import.meta.glob<string>('./generated/*.css', { query: '?raw', import: 'default', eager: true });
const hostSheets: Partial<Record<HostTheme, string>> = {
  directChannelShipped: generated['./generated/direct-channel-shipped.css'],
  directChannelDarkEnabled: generated['./generated/direct-channel-dark-enabled.css'],
};
const needsSheet = (theme: HostTheme) => theme === 'directChannelShipped' || theme === 'directChannelDarkEnabled';

/** Which host themes this checkout can run (the Direct Channel ones need the compiled sheets). */
export const availableHostThemes = (): HostTheme[] =>
  HOST_THEMES.filter((theme) => !needsSheet(theme) || hostSheets[theme] !== undefined);

const COMPILE_HINT =
  'Compile them: HOST_THEME_SASS=<sass >= 1.79 package dir> node src/test-utils/host-themes/compile-host-themes.mjs <rc-webapp>/html/theming';

const storybookThemeSheets = () =>
  Array.from(document.styleSheets).filter(
    ({ ownerNode }) =>
      ownerNode instanceof Element &&
      (ownerNode.getAttribute('data-vite-dev-id') ?? '').includes('/.storybook/theming.css'),
  );

export type HostThemeOptions = {
  themes?: readonly HostTheme[];
  schemes?: readonly ColorScheme[];
  /** Leave out themes whose sheet was not compiled instead of throwing. */
  skipUnavailable?: boolean;
};

export const readHostThemes = <T>(
  read: () => T,
  { themes = HOST_THEMES, schemes = ['light', 'dark'], skipUnavailable = false }: HostThemeOptions = {},
): Partial<Record<HostThemeKey, T>> => {
  const missing = themes.filter((theme) => needsSheet(theme) && hostSheets[theme] === undefined);
  if (missing.length && !skipUnavailable) {
    throw new HostThemeUnavailableError(`No compiled sheet for ${missing.join(', ')}. ${COMPILE_HINT}`);
  }
  const empty = themes.filter((theme) => hostSheets[theme] === '');
  if (empty.length)
    throw new HostThemeUnavailableError(`The sheet for ${empty.join(', ')} loaded empty (not a browser run?)`);
  const root = document.documentElement;
  const previousScheme = root.getAttribute('data-color-scheme');
  const previousColorScheme = root.style.colorScheme;
  const sheets = storybookThemeSheets();
  if (themes.includes('storybook') && sheets.length === 0) {
    throw new HostThemeUnavailableError(
      'The Storybook theme sheet (.storybook/theming.css) is not loaded in this document',
    );
  }
  const previouslyDisabled = sheets.map((sheet) => sheet.disabled);
  const host = document.createElement('style');
  host.setAttribute('data-host-theme', '');
  const results: Partial<Record<HostThemeKey, T>> = {};
  try {
    for (const theme of themes) {
      if (missing.includes(theme)) continue;
      for (const sheet of sheets) sheet.disabled = theme !== 'storybook';
      host.textContent = hostSheets[theme] ?? '';
      if (host.textContent) document.head.append(host);
      else host.remove();
      for (const scheme of schemes) {
        applyColorScheme(scheme);
        const key = `${theme}${scheme === 'light' ? 'Light' : 'Dark'}` as HostThemeKey;
        try {
          results[key] = read();
        } catch (error) {
          if (error instanceof Error) error.message = `${key}: ${error.message}`;
          throw error;
        }
      }
    }
  } finally {
    host.remove();
    sheets.forEach((sheet, index) => {
      sheet.disabled = previouslyDisabled[index];
    });
    if (previousScheme === null) root.removeAttribute('data-color-scheme');
    else root.setAttribute('data-color-scheme', previousScheme);
    root.style.colorScheme = previousColorScheme;
  }
  return results;
};

/** readContrast(element) under every host theme and scheme. */
export const readContrastInHostThemes = (element: Element, options: HostThemeOptions & ContrastOptions = {}) =>
  readHostThemes((): ContrastReading => readContrast(element, options), options);
