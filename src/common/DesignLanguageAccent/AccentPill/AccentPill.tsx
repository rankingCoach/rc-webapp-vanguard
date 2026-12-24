import styles from './AccentPill.module.scss';
import { classNames } from '@helpers/classNames';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import { ACCENT_PILL_LABELS, AccentPillKind } from './accent-pill-labels';

export interface AccentPillProps {
  /** What the pill says: New, Rank 1, Best result, ADO suggests or Recommended (accent-pill-labels.ts). */
  kind: AccentPillKind;
  /** @deprecated Has no effect: the pill shows in every look. */
  everyLook?: boolean;
  className?: string;
  testId?: string;
}

/**
 * The accent pill (board GST-33 `.hi-pill`): 20 px high, 11 / 700 upper case, `--agent-accent` with
 * `--agent-accent-text` text. Its word is its accessible name. One per card or row, at most three marks per screen
 * view, never in a card with review stars.
 */
export const AccentPill = (props: AccentPillProps) => {
  const { kind, className, testId } = props;

  return (
    <span className={classNames(styles.pill, className)} data-slot="accent-pill" data-testid={testId}>
      <Text type={TextTypes.textCaption} fontWeight={FontWeights.bold} color="inherit" textWrap="no-wrap" uppercase>
        {ACCENT_PILL_LABELS[kind]}
      </Text>
    </span>
  );
};
