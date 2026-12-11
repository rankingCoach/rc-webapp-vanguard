/**
 * The words an accent pill may say (knowledge/reference/design-language-accent.md: ADO, New, Moment), as their JS
 * translation keys. German: Neu, Platz 1, Bestwert, ADO schlägt vor, Empfohlen. A new word is a new entry here, with a
 * meaning from the rule, so every screen says the same thing the same way.
 */
export const ACCENT_PILL_LABELS = {
  /** New: an unseen item (a mention, a menu entry the customer has not opened). */
  new: 'New',
  /** Moment: the item at place 1 (a keyword, the customer among the competitors). */
  rankOne: 'Rank 1',
  /** Moment: the best point of a chart period, the best campaign, the link with the most clicks. */
  bestResult: 'Best result',
  /** ADO: a task, connection or ad version ADO suggests. */
  adoSuggests: 'ADO suggests',
  /** ADO: the offer ADO recommends among several (upsell cards). */
  recommended: 'Recommended',
} as const;

export type AccentPillKind = keyof typeof ACCENT_PILL_LABELS;
