import directChannel from '../../../.storybook/rc-themes/direct-channel.css?raw';
import directChannelDark from '../../../.storybook/rc-themes/direct-channel-dark.css?raw';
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
 * The Direct Channel sheets are the tracked rc-webapp compiles the Storybook "Host theme" toolbar also shows
 * (.storybook/rc-themes/, refreshed by scripts/refresh-rc-themes.mjs). A sheet picked in that toolbar is switched off
 * while the runner measures. The colour scheme is switched like the Storybook toolbar does (root color-scheme +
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

/** Which .storybook/rc-themes/<id>.css each rc host theme measures. */
export const HOST_THEME_SOURCES = {
  directChannelShipped: 'direct-channel',
  directChannelDarkEnabled: 'direct-channel-dark',
} as const;
const hostSheets: Partial<Record<HostTheme, string>> = {
  directChannelShipped: directChannel,
  directChannelDarkEnabled: directChannelDark,
};

const storybookThemeSheets = () =>
  Array.from(document.styleSheets).filter(
    ({ ownerNode }) =>
      ownerNode instanceof Element &&
      (ownerNode.getAttribute('data-vite-dev-id') ?? '').includes('/.storybook/theming.css'),
  );

export type HostThemeOptions = {
  themes?: readonly HostTheme[];
  schemes?: readonly ColorScheme[];
};

export const readHostThemes = <T>(
  read: () => T,
  { themes = HOST_THEMES, schemes = ['light', 'dark'] }: HostThemeOptions = {},
): Partial<Record<HostThemeKey, T>> => {
  // The spec project (jsdom) blanks CSS content: measuring there would silently measure no host theme.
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
  const toolbarTheme = document.querySelector<HTMLStyleElement>('style[data-rc-host-theme]');
  const toolbarMedia = toolbarTheme?.getAttribute('media') ?? null;
  toolbarTheme?.setAttribute('media', 'not all');
  const host = document.createElement('style');
  host.setAttribute('data-host-theme', '');
  const results: Partial<Record<HostThemeKey, T>> = {};
  try {
    for (const theme of themes) {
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
    if (toolbarMedia === null) toolbarTheme?.removeAttribute('media');
    else toolbarTheme?.setAttribute('media', toolbarMedia);
    if (previousScheme === null) root.removeAttribute('data-color-scheme');
    else root.setAttribute('data-color-scheme', previousScheme);
    root.style.colorScheme = previousColorScheme;
  }
  return results;
};

/** readContrast(element) under every host theme and scheme. */
export const readContrastInHostThemes = (element: Element, options: HostThemeOptions & ContrastOptions = {}) =>
  readHostThemes((): ContrastReading => readContrast(element, options), options);
