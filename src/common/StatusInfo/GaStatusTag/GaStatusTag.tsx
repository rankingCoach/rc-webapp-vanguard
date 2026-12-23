import styles from './GaStatusTag.module.scss';
import { classNames } from '@helpers/classNames';
import { LoaderCircle } from 'lucide-react';
import type { StatusBadgeStatus } from '@vanguard/StatusBadge/StatusBadge';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';

export interface GaStatusTagProps {
  /** The badge status `getDataFromStatus` derives from the campaign or ad state. */
  badgeStatus: StatusBadgeStatus;
  /** Translation key of the state ("active", "Paused", "creating ad account"). */
  text: string;
  testId?: string;
}

const TONES: Partial<Record<StatusBadgeStatus, 'ok' | 'neutral' | 'err'>> = {
  success: 'ok',
  danger: 'err',
};

/**
 * The flat state tag of the Google Ads status card (SWP-56 note 3, P2): a 22 px pill with a dot,
 * active ok, the errors, locked and disapproved err, every other state neutral (a paused campaign is no warning). A state
 * that runs by itself (publishing, creating, verifying) shows the spinner in place of the dot.
 */
export const GaStatusTag = (props: GaStatusTagProps) => {
  const { badgeStatus, text, testId } = props;
  const tone = TONES[badgeStatus] ?? 'neutral';
  const isRunning = badgeStatus === 'publishing';

  return (
    <span className={classNames(styles.tag, styles[tone])} data-testid={testId}>
      {isRunning ? (
        <LoaderCircle className={styles.spinner} size={12} strokeWidth={2.5} aria-hidden={true} />
      ) : (
        <span className={styles.dot} aria-hidden={true} />
      )}
      <Text type={TextTypes.textCaption} fontWeight={FontWeights.bold} color="inherit" textWrap="no-wrap" ellipsis>
        {text}
      </Text>
    </span>
  );
};
