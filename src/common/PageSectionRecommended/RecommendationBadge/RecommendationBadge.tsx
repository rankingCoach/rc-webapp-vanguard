import styles from './RecommendationBadge.module.scss';
import { AccentPill } from '@common/DesignLanguageAccent';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import { CircleAlert } from 'lucide-react';
import React from 'react';

export interface RecommendationBadgeProps {
  testId?: string;
  /** The words of the `attention` tone; a recommendation always says "Recommended". */
  title?: string;
  /**
   * `recommendation` (default): the accent pill "Recommended" (GST-33). `attention`: a flat amber tag with an alert
   * icon, e.g. for a missing connection: a warning, never the accent (P36, SWP-35).
   */
  tone?: 'recommendation' | 'attention';
}

/** The small label above the title of a recommendation (SWP-08 note 7). */
export const RecommendationBadge = (props: RecommendationBadgeProps) => {
  const { testId, title, tone = 'recommendation' } = props;

  if (tone === 'recommendation') {
    return <AccentPill kind={'recommended'} testId={testId} />;
  }

  return (
    <span data-testid={testId} className={styles.tag}>
      <CircleAlert size={12} strokeWidth={2} aria-hidden={true} />
      <Text type={TextTypes.textCaption} fontWeight={FontWeights.bold} color="inherit" textWrap={'no-wrap'}>
        {title}
      </Text>
    </span>
  );
};
