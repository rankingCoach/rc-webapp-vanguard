import styles from './CompetitionChartAnnotation.module.scss';
import { classNames } from '@helpers/classNames';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { StarRating } from '@vanguard/StarRating/StarRating';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import React from 'react';
import type { ScoreRank } from '../../competition-chart-geometry';

export interface CompetitionChartAnnotationProps {
  /** The analysed business: its card is light blue and its line has the accent colour. Its name is not translated. */
  isOwn?: boolean;
  /** Colours the stars: red for the lowest of the three scores, yellow for the middle one, green for the best. */
  rank: ScoreRank;
  companyName: string;
  scoreRating: number;
  lineHeight: number;
  clicked?: boolean;
  isMobile?: boolean;
  /** Desktop only: moves the card sideways off its line (px) so it stays inside the chart and clear of the other cards. */
  cardOffsetX?: number;
}

export const CompetitionChartAnnotation = (props: CompetitionChartAnnotationProps) => {
  const { companyName, scoreRating, rank, isOwn = false, lineHeight = 170, clicked, isMobile, cardOffsetX = 0 } = props;
  const lineLength = `${lineHeight + (clicked ? 10 : 0)}px`;

  return (
    <ComponentContainer
      className={classNames(
        styles.annotation,
        isMobile && styles.mobile,
        isOwn && styles.own,
        clicked && styles.clicked,
      )}
    >
      <div
        data-testid="competition-chart-annotation-card"
        data-marker-card={true}
        className={styles.card}
        style={isMobile ? undefined : { left: cardOffsetX }}
      >
        <Text
          type={TextTypes.textCaption}
          fontWeight={FontWeights.bold}
          color="inherit"
          className={styles.name}
          textWrap={'no-wrap'}
          translate={!isOwn}
        >
          {companyName}
        </Text>

        <div className={styles.score}>
          <Text type={TextTypes.textCaption} fontWeight={FontWeights.bold} color="inherit" translate={false}>
            {scoreRating}
          </Text>
          <div className={classNames(styles.stars, styles[rank])}>
            <StarRating value={scoreRating} size={20} color="currentColor" />
          </div>
        </div>
      </div>

      <div
        data-testid="competition-chart-annotation-line"
        className={styles.line}
        style={isMobile ? { width: lineLength } : { height: lineLength }}
      />
    </ComponentContainer>
  );
};
