import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import type { ReactNode } from 'react';
import styles from './SubtopicDetails.module.scss';
import { SubtopicDetailsDesignLanguage } from './SubtopicDetailsDesignLanguage';

export interface SubtopicDetailsProps {
  subtopic: {
    topic?: string | null;
    examples?: readonly string[] | null;
    improvementSuggestions?: string | null;
  };
  topicName?: string;
  onClose?: () => void;
  gauge: ReactNode;
  classicDetails?: ReactNode;
}

export const SubtopicDetails = (props: SubtopicDetailsProps) => {
  const hasDesignLanguage = useHasDesignLanguageAttribute();
  if (hasDesignLanguage) return <SubtopicDetailsDesignLanguage {...props} />;

  const { subtopic, gauge, classicDetails } = props;
  return (
    <div className={styles.subtopicDetailsContainer}>
      <div className={styles.subtopicHeader}>
        <div className={styles.subtopicGauge}>{gauge}</div>
        <Text type={TextTypes.textIntro} fontWeight={FontWeights.bold} translate={false}>
          {subtopic.topic}
        </Text>
      </div>
      {classicDetails}
    </div>
  );
};
