import styles from './AccentPill.module.scss';
import { classNames } from '@helpers/classNames';
import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
import { Text } from '@vanguard/Text/Text';
import { ACCENT_PILL_LABELS, AccentPillKind } from './accent-pill-labels';

export interface AccentPillProps {
  /** What the pill says: New, Rank 1, Best result, ADO suggests or Recommended (accent-pill-labels.ts). */
  kind: AccentPillKind;
  className?: string;
  testId?: string;
}

/**
 * The accent pill (board GST-33 `.hi-pill`): 20 px high, 11 / 700 upper case, `--agent-accent` with
 * `--agent-accent-text` text. Its word is its accessible name. One per card or row, at most three marks per screen
 * view, never in a card with review stars. Renders nothing while the design language is off.
 */
export const AccentPill = (props: AccentPillProps) => {
  const { kind, className, testId } = props;
  const designLanguage = useHasDesignLanguageAttribute();

  if (!designLanguage) {
    return null;
  }

  return (
    <span className={classNames(styles.pill, className)} data-slot="accent-pill" data-testid={testId}>
      <Text className={styles.label}>{ACCENT_PILL_LABELS[kind]}</Text>
    </span>
  );
};
