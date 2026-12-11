import type { CSSProperties } from 'react';

/** A theme a story frame shows the accent parts in. */
export interface AccentStoryTheme {
  id: string;
  name: string;
  /** The accent roles re-declared on the frame; empty for the app's own theme (the body's roles apply). */
  roleStyle: CSSProperties;
}

// rc-webapp's compiled partner themes are not in Vanguard: the --ado-highlight family of
// html/theming/definitions/1and1/1and1.scss and uniteddomains/uniteddomains.scss.
const IONOS_ROLES = {
  '--dl-hi': '#11c7e6',
  '--dl-hi-on': '#00272f',
  '--dl-hi-soft': '#e1f8fe',
  '--dl-hi-strong': '#047689',
} as CSSProperties;

const UNITED_DOMAINS_ROLES = {
  '--dl-hi': '#cc4344',
  '--dl-hi-on': '#ffffff',
  '--dl-hi-soft': '#fef0ee',
  '--dl-hi-strong': '#ab413f',
} as CSSProperties;

/** Vanguard's Storybook has no rcDesignLanguage toolbar yet: a story sets the body attribute itself. */
export const withDesignLanguageAttribute = () => {
  document.body.setAttribute('data-design-language', '');
  return () => document.body.removeAttribute('data-design-language');
};

/**
 * RC (warm yellow), IONOS (1and1, cyan) and united-domains (red with a white -on: the weakest contrast of the 16
 * themes, 4.72 : 1 for the pill).
 */
export const ACCENT_STORY_THEMES: AccentStoryTheme[] = [
  { id: 'rc', name: 'rankingCoach', roleStyle: {} },
  { id: 'ionos', name: 'IONOS (1and1)', roleStyle: IONOS_ROLES },
  { id: 'united-domains', name: 'united-domains', roleStyle: UNITED_DOMAINS_ROLES },
];
