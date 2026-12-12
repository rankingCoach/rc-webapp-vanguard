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

// The stock sheet's owner elements (Vite dev: <style data-vite-dev-id=".../.storybook/theming.css">).
const stockOwners = () =>
  Array.from(
    document.querySelectorAll<HTMLStyleElement | HTMLLinkElement>('style[data-vite-dev-id], link[data-vite-dev-id]'),
  ).filter((owner) => (owner.getAttribute('data-vite-dev-id') ?? '').includes('/.storybook/theming.css'));

/** A sheet paints only when it exists, is enabled and its owner's media query matches (the toolbar uses "not all"). */
const applies = (owner: HTMLStyleElement | HTMLLinkElement) => {
  const media = owner.getAttribute('media');
  return Boolean(owner.sheet && !owner.sheet.disabled && (!media || matchMedia(media).matches));
};

// A stock token every theming.css build declares on :root: proof the stock theme reaches the page, not just the sheet.
const STOCK_PROBE = '--p100';

export type HostThemeOptions = {
  themes?: readonly HostTheme[];
  schemes?: readonly ColorScheme[];
};

/** Refuses to measure a mode whose sheets are not what it claims: no result is better than a fictional one. */
const assertApplied = (
  theme: HostTheme,
  owners: Array<HTMLStyleElement | HTMLLinkElement>,
  host: HTMLStyleElement,
  toolbarTheme: HTMLStyleElement | null,
) => {
  const fail = (why: string) => {
    throw new HostThemeUnavailableError(`${theme}: ${why}`);
  };
  if (toolbarTheme && applies(toolbarTheme)) fail('the toolbar host theme still applies');
  if (theme === 'storybook') {
    if (!owners.every(applies)) fail('the stock sheet (.storybook/theming.css) is not applied');
    if (!getComputedStyle(document.documentElement).getPropertyValue(STOCK_PROBE).trim())
      fail(`the stock token ${STOCK_PROBE} does not reach :root`);
  } else if (owners.some(applies)) fail('the stock sheet still applies');
  if (hostSheets[theme] && !(host.isConnected && applies(host))) fail('the host sheet is not applied');
};

type Mode = { theme: HostTheme; scheme: ColorScheme; key: HostThemeKey };

/**
 * Sets up a run over `themes` × `schemes`: validates, saves every sheet, media and scheme it will touch, and yields
 * a session whose enter() applies one theme (asserted) and modes() lists the keys; close() restores everything.
 */
const openHostThemes = ({ themes = HOST_THEMES, schemes = ['light', 'dark'] }: HostThemeOptions) => {
  // The spec project (jsdom) blanks CSS content: measuring there would silently measure no host theme.
  const empty = themes.filter((theme) => hostSheets[theme] === '');
  if (empty.length)
    throw new HostThemeUnavailableError(`The sheet for ${empty.join(', ')} loaded empty (not a browser run?)`);
  const root = document.documentElement;
  const previousScheme = root.getAttribute('data-color-scheme');
  const previousColorScheme = root.style.colorScheme;
  const owners = stockOwners();
  if (themes.includes('storybook') && owners.length === 0) {
    throw new HostThemeUnavailableError(
      'The Storybook theme sheet (.storybook/theming.css) is not loaded in this document',
    );
  }
  // The toolbar switches the stock sheet off with media="not all"; the stock pass needs it on (review 48 F4).
  const saved = owners.map((owner) => ({ owner, media: owner.getAttribute('media'), disabled: owner.sheet?.disabled }));
  for (const owner of owners) if (!applies(owner) && owner.getAttribute('media')) owner.removeAttribute('media');
  const toolbarTheme = document.querySelector<HTMLStyleElement>('style[data-rc-host-theme]');
  const toolbarMedia = toolbarTheme?.getAttribute('media') ?? null;
  toolbarTheme?.setAttribute('media', 'not all');
  const host = document.createElement('style');
  host.setAttribute('data-host-theme', '');
  const modes: Mode[] = themes.flatMap((theme) =>
    schemes.map((scheme) => ({
      theme,
      scheme,
      key: `${theme}${scheme === 'light' ? 'Light' : 'Dark'}` as HostThemeKey,
    })),
  );
  let current: HostTheme | undefined;
  return {
    modes,
    /** Applies the mode (theme sheets, then scheme) and asserts its sheets apply. */
    enter: ({ theme, scheme }: Mode) => {
      if (theme !== current) {
        for (const owner of owners) if (owner.sheet) owner.sheet.disabled = theme !== 'storybook';
        host.textContent = hostSheets[theme] ?? '';
        if (host.textContent) document.head.append(host);
        else host.remove();
        current = theme;
      }
      assertApplied(theme, owners, host, toolbarTheme);
      applyColorScheme(scheme);
    },
    close: () => {
      host.remove();
      for (const { owner, media, disabled } of saved) {
        if (media === null) owner.removeAttribute('media');
        else owner.setAttribute('media', media);
        if (owner.sheet && disabled !== undefined) owner.sheet.disabled = disabled;
      }
      if (toolbarMedia === null) toolbarTheme?.removeAttribute('media');
      else toolbarTheme?.setAttribute('media', toolbarMedia);
      if (previousScheme === null) root.removeAttribute('data-color-scheme');
      else root.setAttribute('data-color-scheme', previousScheme);
      root.style.colorScheme = previousColorScheme;
    },
  };
};

const prefixed = (key: HostThemeKey, error: unknown) => {
  if (error instanceof Error) error.message = `${key}: ${error.message}`;
  return error;
};

export const readHostThemes = <T>(read: () => T, options: HostThemeOptions = {}): Partial<Record<HostThemeKey, T>> => {
  const session = openHostThemes(options);
  const results: Partial<Record<HostThemeKey, T>> = {};
  try {
    for (const mode of session.modes) {
      session.enter(mode);
      try {
        results[mode.key] = read();
      } catch (error) {
        throw prefixed(mode.key, error);
      }
    }
  } finally {
    session.close();
  }
  return results;
};

/**
 * readHostThemes for reads that must await (rendered-glyph screenshots). Each mode stays applied across the await;
 * nothing else may change host sheets or the scheme meanwhile (the sweep and stories run one read at a time).
 */
export const readHostThemesAsync = async <T>(
  read: () => Promise<T>,
  options: HostThemeOptions = {},
): Promise<Partial<Record<HostThemeKey, T>>> => {
  const session = openHostThemes(options);
  const results: Partial<Record<HostThemeKey, T>> = {};
  try {
    for (const mode of session.modes) {
      session.enter(mode);
      try {
        results[mode.key] = await read();
      } catch (error) {
        throw prefixed(mode.key, error);
      }
    }
  } finally {
    session.close();
  }
  return results;
};

/** readContrast(element) under every host theme and scheme. */
export const readContrastInHostThemes = (element: Element, options: HostThemeOptions & ContrastOptions = {}) =>
  readHostThemes((): ContrastReading => readContrast(element, options), options);
