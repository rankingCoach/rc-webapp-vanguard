import { DrawerLayout } from '@common/DrawerLayout/DrawerLayout';
import { Lightbulb } from "lucide-react";
import { Text } from '@vanguard/Text/Text';
import type { SubtopicDetailsProps } from './SubtopicDetails';
import styles from './SubtopicDetailsDesignLanguage.module.scss';

/**
 * The subtopic drawer in the shell of P25 (SWP-52 note 9): no title text in the head (the subtopic's name names the
 * drawer for assistive tech); the gauge at 96 px with its word beside the light line "Reviews analysis · topic" and the
 * name 20 / 28 / 700; "Examples from reviews" as an overline with each quote italic behind a 3 px rule; the
 * recommendation as a flat information tile with the bulb.
 */
export const SubtopicDetailsDesignLanguage = (props: SubtopicDetailsProps) => {
  const { subtopic, topicName, onClose, gauge } = props;
  const examples = subtopic.examples ?? [];

  return (
    <DrawerLayout
      testId={"reputation-subtopic-drawer"}
      accessibleName={subtopic.topic ?? undefined}
      onClose={onClose}
      width={"small"}
    >
      <div className={styles.header}>
        <div className={styles.gauge} data-testid={"reputation-subtopic-gauge"}>
          {gauge}
        </div>
        <div className={styles.names}>
          <div className={styles.topicLine}>
            <Text>{"Reviews analysis"}</Text>
            {topicName && (
              <>
                <span aria-hidden={true}>{"·"}</span>
                <Text>{topicName}</Text>
              </>
            )}
          </div>
          <Text className={styles.name} translate={false}>
            {subtopic.topic}
          </Text>
        </div>
      </div>

      {examples.length > 0 && (
        <div className={styles.examples} data-testid={"reputation-topic-examples-examples"}>
          <Text className={styles.overline}>{"Examples from reviews"}</Text>
          {examples.map((example, index) => (
            // the quotation marks are the language's (key "“%example%”", German „%example%“)
            <Text key={index} className={styles.quote} replacements={{ example }}>
              {"“%example%”"}
            </Text>
          ))}
        </div>
      )}

      {subtopic.improvementSuggestions && (
        <div className={styles.recommendation} data-testid={"reputation-topic-examples-suggestions"}>
          <Lightbulb className={styles.bulb} size={18} strokeWidth={2} aria-hidden={true} />
          <div className={styles.recommendationText}>
            <Text className={styles.recommendationTitle}>{"Recommendation"}</Text>
            <Text className={styles.recommendationBody} translate={false}>
              {subtopic.improvementSuggestions}
            </Text>
          </div>
        </div>
      )}
    </DrawerLayout>
  );
};
