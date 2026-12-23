import { TEXT_INK, TEXT_INK_LIGHT } from '@helpers/text-ink';
import { DrawerLayout } from '@common/DrawerLayout/DrawerLayout';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import { Lightbulb } from 'lucide-react';
import type { ReactNode } from 'react';
import styles from './SubtopicDetails.module.scss';

export interface SubtopicDetailsProps {
  subtopic: {
    topic?: string | null;
    examples?: readonly string[] | null;
    improvementSuggestions?: string | null;
  };
  topicName?: string;
  onClose?: () => void;
  gauge: ReactNode;
  /** @deprecated No effect: every look shows the quotes and the recommendation of `subtopic`. */
  classicDetails?: ReactNode;
}

/**
 * The content of a subtopic drawer, opened with `DrawerService.open`: no title text in the head (the subtopic's name
 * names the drawer for assistive tech); the gauge at 96 px beside the light line "Reviews analysis · topic" and the
 * name; "Examples from reviews" with each quote italic behind a 3 px rule; the recommendation as a flat tile with the
 * bulb.
 */
export const SubtopicDetails = (props: SubtopicDetailsProps) => {
  const { subtopic, topicName, onClose, gauge } = props;
  const examples = subtopic.examples ?? [];

  return (
    <DrawerLayout
      testId={'reputation-subtopic-drawer'}
      accessibleName={subtopic.topic ?? undefined}
      onClose={onClose}
      width={'small'}
    >
      <div className={styles.header}>
        <div className={styles.gauge} data-testid={'reputation-subtopic-gauge'}>
          {gauge}
        </div>
        <div className={styles.names}>
          <div className={styles.topicLine}>
            <Text type={TextTypes.textCaption} color={TEXT_INK_LIGHT}>
              {'Reviews analysis'}
            </Text>
            {topicName && (
              <>
                <span aria-hidden={true}>{'·'}</span>
                <Text type={TextTypes.textCaption} color={TEXT_INK_LIGHT}>
                  {topicName}
                </Text>
              </>
            )}
          </div>
          <Text
            type={TextTypes.textIntro}
            fontWeight={FontWeights.bold}
            color="var(--heading-color, var(--fn-fg, #263349))"
            translate={false}
          >
            {subtopic.topic}
          </Text>
        </div>
      </div>

      {examples.length > 0 && (
        <div className={styles.examples} data-testid={'reputation-topic-examples-examples'}>
          <div className={styles.overline}>
            <Text type={TextTypes.textCaption} fontWeight={FontWeights.bold} color={TEXT_INK_LIGHT} uppercase>
              {'Examples from reviews'}
            </Text>
          </div>
          {examples.map((example, index) => (
            // the quotation marks are the language's (key "“%example%”", German „%example%“)
            <div key={index} className={styles.quote}>
              <Text type={TextTypes.textHelp} color={TEXT_INK} replacements={{ example }}>
                {'“%example%”'}
              </Text>
            </div>
          ))}
        </div>
      )}

      {subtopic.improvementSuggestions && (
        <div className={styles.recommendation} data-testid={'reputation-topic-examples-suggestions'}>
          <Lightbulb className={styles.bulb} size={18} strokeWidth={2} aria-hidden={true} />
          <div className={styles.recommendationText}>
            <Text type={TextTypes.textHelp} fontWeight={FontWeights.bold} color={TEXT_INK}>
              {'Recommendation'}
            </Text>
            <Text type={TextTypes.textHelp} color={TEXT_INK} translate={false}>
              {subtopic.improvementSuggestions}
            </Text>
          </div>
        </div>
      )}
    </DrawerLayout>
  );
};
