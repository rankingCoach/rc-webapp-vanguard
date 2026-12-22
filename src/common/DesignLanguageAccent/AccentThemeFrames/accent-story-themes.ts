import type { CSSProperties } from 'react';

/** A theme a story frame shows the accent parts in. */
export interface AccentStoryTheme {
  id: string;
  name: string;
  /** The accent variables re-declared on the frame; empty for the app's own theme (the body's values apply). */
  roleStyle: CSSProperties;
}

// rc-webapp's compiled partner themes are not in Vanguard: the --agent-accent family of
// html/theming/definitions/1and1/1and1.scss and uniteddomains/uniteddomains.scss. The accent parts read the theme's
// --agent-accent family directly: a frame re-declares the four variables with the partner's values, so its parts
// take them instead of the body's.
const IONOS_ROLES = {
  '--agent-accent': '#11c7e6',
  '--agent-accent-text': '#00272f',
  '--agent-accent-light': '#e1f8fe',
  '--agent-accent-dark': '#047689',
} as CSSProperties;

const UNITED_DOMAINS_ROLES = {
  '--agent-accent': '#cc4344',
  '--agent-accent-text': '#ffffff',
  '--agent-accent-light': '#fef0ee',
  '--agent-accent-dark': '#ab413f',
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
