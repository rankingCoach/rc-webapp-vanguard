import { AccentPill } from '@common/DesignLanguageAccent';
import { classNames } from '@helpers/classNames';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import { CircleAlert } from 'lucide-react';
import React from 'react';

import styles from './RecommendationBadge.module.scss';

export interface RecommendationBadgeProps {
  testId?: string;
  title?: string;
  /**
   * `ribbon` (default): the tilted green ribbon at the section's edge. `tag`: the design language's flat warning tag
   * (22 px, the warning tint, an alert icon) placed in the text column above the title (SWP-08 note 7).
   */
  variant?: 'ribbon' | 'tag';
  /**
   * The tag's tone (P36, SWP-35): `recommendation` (the accent pill "Recommended", GST-33; `title` is not shown) or
   * `attention` (amber with an alert, a missing connection: a warning, never the accent). The ribbon has one look.
   */
  tone?: 'recommendation' | 'attention';
  // @todo Add color: "success" | "warning" Prop ---> to use s400 and s500 respectively
}

export const RecommendationBadge = (props: RecommendationBadgeProps) => {
  const { testId, title, variant = 'ribbon', tone = 'recommendation' } = props;

  if (variant === 'tag' && tone === 'recommendation') {
    return <AccentPill kind={'recommended'} testId={testId} />;
  }

  if (variant === 'tag') {
    return (
      <span data-testid={testId} className={styles.tag}>
        <CircleAlert size={12} strokeWidth={2} aria-hidden={true} />
        <Text className={styles.tagText} textWrap={'no-wrap'}>
          {title}
        </Text>
      </span>
    );
  }

  return (
    <ComponentContainer testId={testId} className={classNames(styles.container)}>
      <Text type={TextTypes.textIntro} fontWeight={FontWeights.bold} textTight={true} color={'var(--fn-fg-on-dark, inherit)'}>
        {title}
      </Text>

      <div className={classNames(styles.corner)} />
    </ComponentContainer>
  );
};
