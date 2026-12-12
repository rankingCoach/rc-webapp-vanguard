import styles from './AiVisibilityLevelPill.module.scss';
import { getStatusByPercentage, VisibilityStatus } from '@common/AiVisibilityCategoriesCard/getStatusByPercentage';
import { classNames } from '@helpers/classNames';
import { Text, FontWeights, TextTypes } from '@vanguard/Text/Text';

const LEVEL_CLASS_NAMES: Record<VisibilityStatus, string> = {
  Bad: styles.bad,
  Unstable: styles.unstable,
  Stable: styles.stable,
  Good: styles.good,
  Excellent: styles.excellent,
};

export interface AiVisibilityLevelPillProps {
  score: number;
  testId?: string;
}

/**
 * The header's one mark of the level (GST-24A note 4): its own white fill, a dot in the score colour, the word in the
 * level's dark step. The fill is the pill's own, so the word reads the same on every theme's surface (GST-24D note 5).
 */
export const AiVisibilityLevelPill = (props: AiVisibilityLevelPillProps) => {
  const { score, testId } = props;
  const level = getStatusByPercentage(score);

  return (
    <span className={classNames(styles.pill, LEVEL_CLASS_NAMES[level])} data-level={level} data-testid={testId}>
      <span className={styles.dot} aria-hidden="true" />
      <Text type={TextTypes.textCaption} fontWeight={FontWeights.bold} color="inherit" className={styles.label}>
        {level}
      </Text>
    </span>
  );
};
