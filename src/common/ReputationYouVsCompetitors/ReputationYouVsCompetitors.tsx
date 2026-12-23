import { DashboardCard } from '@common/DashboardCard/DashboardCard';
import { WebReputationVsCompetitors } from '@common/WebReputationVsCompetitors/WebReputationVsCompetitors';
import { Skeleton, SkeletonTypes } from '@vanguard/Skeleton/Skeleton';
import { FontWeights, Text } from '@vanguard/Text/Text';
import classNames from 'classnames';
import type { ReactNode } from 'react';

import styles from './ReputationYouVsCompetitors.module.scss';

export interface ReputationRanking {
  position: number;
  /** Localized sentence. The optional rank badge in the sentence uses id="rank_badge". */
  text: string;
}

export interface ReputationYouVsCompetitorsProps {
  ownRanking: ReputationRanking & { unranked?: boolean };
  competitorRanking?: ReputationRanking & { name: string };
  ownRating: number;
  bestInClassRating: number;
  crownImageSrc?: string;
  /** Rendered by the host when the review-sources feature is available. */
  reviewSources?: ReactNode;
  /** Already translated by the host. */
  cardTitle: string;
  footer?: ReactNode;
  isLoading?: boolean;
  useDashboardCard?: boolean;
  hideRatingComparison?: boolean;
  layout?: 'panel' | 'cards';
}

export const ReputationYouVsCompetitors = ({
  ownRanking,
  competitorRanking,
  ownRating,
  bestInClassRating,
  crownImageSrc,
  reviewSources,
  footer,
  cardTitle,
  isLoading = false,
  useDashboardCard = true,
  hideRatingComparison = false,
  layout = 'panel',
}: ReputationYouVsCompetitorsProps) => {
  if (isLoading) {
    return <Skeleton type={SkeletonTypes.rectangle} width="100%" height="184px" className={styles.placeholder} />;
  }

  const showRating = !hideRatingComparison && ownRating !== 0;
  const showSources = Boolean(reviewSources) && ownRating !== 0;
  const content = (
    <div className={styles.container}>
      {(showRating || showSources) && (
        <div className={classNames(styles.body, !showSources && styles.noReviewSources, !showRating && styles.onlyReviewSources)}>
          {showRating && (
            <div className={styles.comparison}>
              <WebReputationVsCompetitors
                isLoading={false}
                ownRating={ownRating}
                bestInClassRating={bestInClassRating}
                crownImageSrc={crownImageSrc}
                isInline
                isRowLayout={!showSources}
              />
            </div>
          )}
          {showSources && <div className={styles.topSources}>{reviewSources}</div>}
        </div>
      )}
      <div className={styles.rankings}>
        {ownRanking.unranked ? (
          <Text translate={false} fontWeight={FontWeights.bold}>{ownRanking.text}</Text>
        ) : (
          <div className={classNames(styles.rankingContainer, ownRanking.position === 1 && styles.goldenRank)}>
            <Text translate={false} fontWeight={FontWeights.bold} className={styles.rankingText}>
              {ownRanking.text}
            </Text>
          </div>
        )}
        {competitorRanking?.position === 1 && ownRanking.position !== 1 && Boolean(competitorRanking.name) && (
          <div className={classNames(styles.rankingContainer, styles.goldenRank)}>
            <Text translate={false} className={styles.rankingText}>{competitorRanking.text}</Text>
          </div>
        )}
      </div>
      {(layout === 'panel' || useDashboardCard) && (
        <div className={styles.footer}>{useDashboardCard && footer}</div>
      )}
    </div>
  );

  return useDashboardCard ? (
    <DashboardCard title={cardTitle} titleColor="--you-vs-competitors-title-color" className={styles.card}>
      {content}
    </DashboardCard>
  ) : content;
};
