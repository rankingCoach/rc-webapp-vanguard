export type StoryColorScheme = 'light' | 'dark';

/**
 * Storybook only: the toolbar theme drives light-dark() (inline color-scheme) and, like the host app, the
 * html[data-color-scheme] attribute, so the attribute-gated RGB aliases (--fn-shadow-rgb, --s500-rgb …) follow.
 */
export const applyStoryColorScheme = (theme: StoryColorScheme, doc: Document): void => {
  doc.documentElement.style.colorScheme = theme;
  doc.documentElement.setAttribute('data-color-scheme', theme);
};
