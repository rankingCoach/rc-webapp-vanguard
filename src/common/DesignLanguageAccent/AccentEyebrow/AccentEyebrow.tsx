import styles from './AccentEyebrow.module.scss';
import { classNames } from '@helpers/classNames';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import { SparkleDisc } from '../SparkleDisc/SparkleDisc';

export interface AccentEyebrowProps {
  /** The translation key of the text; default "ADO suggests" ("ADO schlägt vor"). */
  label?: string;
  /** Leads the text with the 16 px sparkle disc. */
  withSparkle?: boolean;
  className?: string;
  testId?: string;
}

/**
 * Rare: "ADO schlägt vor" as 12 / 600 text in `--agent-accent-dark` (board GST-33 `.hi-eyebrow`), for a compact row
 * where a pill is too heavy (a widget in the chat, a table cell). On white, glass, the tint or
 * `--agent-accent-light` only.
 */
export const AccentEyebrow = (props: AccentEyebrowProps) => {
  const { label = 'ADO suggests', withSparkle = false, className, testId } = props;

  return (
    <span className={classNames(styles.eyebrow, className)} data-slot="accent-eyebrow" data-testid={testId}>
      {withSparkle && <SparkleDisc />}
      <Text type={TextTypes.textCaption} fontWeight={FontWeights.bold} color="inherit" textWrap="no-wrap">
        {label}
      </Text>
    </span>
  );
};
