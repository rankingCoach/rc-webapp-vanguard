import { InfoIcon } from '@common/InfoIcon/InfoIcon';
import { breakpoints } from '@config/breakpoints';
import { useWindowResize } from '@custom-hooks/use-window.resize';
import { classNames } from '@helpers/classNames';
import { escapeHtmlText } from '@helpers/escape-html-text';
import { Collapse } from '@vanguard/Collapse/Collapse/Collapse';
import { Icon, IconNames, IconSize } from '@vanguard/Icon';
import { Render } from '@vanguard/Render/Render';
import { StyledSVG } from '@vanguard/StyledSVG/StyledSVG';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import { type ReactElement, type ReactNode, useId, useState } from 'react';

import styles from './ReputationTopicCard.module.scss';

export interface ReputationTopicCardProps {
  topicName: string;
  topicKey?: string;
  description?: string;
  summary?: string;
  artworkSrc?: string;
  subtopicsTitle: string;
  showMoreLabel: string;
  showLessLabel: string;
  gauge: ReactNode;
  examples: ReactNode;
  subtopics: readonly ReactElement[];
  isSimplifiedView?: boolean;
  layout?: 'panel' | 'cards';
}

const numberVisible = 3;

export const ReputationTopicCard = ({
  topicName, topicKey = 'topic', description, summary, artworkSrc,
  subtopicsTitle, showMoreLabel, showLessLabel, gauge, examples, subtopics,
  isSimplifiedView = false, layout = 'panel',
}: ReputationTopicCardProps) => {
  const [expanded, setExpanded] = useState(false);
  const additionalSubtopicsId = useId();
  const windowWidth = useWindowResize();
  const isCards = layout === 'cards';
  const isCardsPhone = isCards && windowWidth < breakpoints.mobile;

  return (
    <div
      className={classNames(styles.topicCard, isCards && styles.topicCardCards)}
      data-testid={`reputation-topic-card-${topicKey.toLowerCase().replace(/_/g, '-')}`}
    >
      <div className={styles.topicCardContent}>
        {!isSimplifiedView && (
          <div className={styles.topicCardHeader}>
            <div className={styles.topicCardHeaderIcon}>
              {artworkSrc && <StyledSVG src={artworkSrc} width={24} height={24} />}
            </div>
            <Text
              type={isCardsPhone ? TextTypes.heading4 : TextTypes.heading3}
              fontWeight={FontWeights.bold}
              className={styles.topicCardHeaderText}
              translate={false}
            >
              {escapeHtmlText(topicName)}
            </Text>
            <InfoIcon message={description} size={IconSize.small} />
          </div>
        )}

        <div className={styles.topicCardSummary}>
          <div className={styles.topicCardGauge}>{gauge}</div>
          <Text
            type={TextTypes.textIntro}
            fontWeight={isSimplifiedView ? FontWeights.bold : FontWeights.regular}
            translate={false}
            className={isSimplifiedView ? styles.styledSummary : undefined}
          >
            {summary}
          </Text>
        </div>

        <div className={styles.topicCardExamples}>{examples}</div>

        <Render if={!isSimplifiedView && subtopics.length > 0} className={styles.topicCardSubtopicsContainer} keepInDom>
          <Text
            fontWeight={FontWeights.bold}
            textAlign="left"
            className={styles.topicCardSubtopicsTitle}
            translate={false}
          >
            {escapeHtmlText(subtopicsTitle)}
          </Text>
          <div className={styles.topicCardSubtopics}>{subtopics.slice(0, numberVisible)}</div>
          <Collapse open={expanded}>
            <div id={additionalSubtopicsId} className={styles.topicCardSubtopics}>{subtopics.slice(numberVisible)}</div>
          </Collapse>

          {subtopics.length > numberVisible && (
            <div className={styles.topicCardShowMoreContainer} data-testid="reputation-subtopics-show-more">
              <button
                type="button"
                aria-expanded={expanded}
                aria-controls={additionalSubtopicsId}
                onClick={() => setExpanded((open) => !open)}
                className={styles.topicCardShowMore}
              >
                <span style={{ position: 'relative' }}>
                  <Text textAlign="center" translate={false}>{escapeHtmlText(expanded ? showLessLabel : showMoreLabel)}</Text>
                </span>
                <Icon
                  className={classNames(styles.disclosureIcon, expanded && styles.disclosureIconExpanded)}
                  color="var(--vgk-role-accent-strong, var(--p700, light-dark(#00495d, #6db3ff)))"
                >
                  {IconNames.caretDown}
                </Icon>
              </button>
            </div>
          )}
        </Render>
      </div>
    </div>
  );
};
