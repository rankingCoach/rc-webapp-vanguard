/**
 * Turn a kebab-case identifier into spaced, capitalized words.
 * e.g. "hero-heading" -> "Hero Heading".
 */
export const convertKebabCaseToTitleCase = (text: string): string =>
  text
    .split('-')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
