import type { ReactNode } from 'react';
import { DashboardCard } from '@common/DashboardCard/DashboardCard';
import { SurfaceCard } from '@common/SurfaceCard/SurfaceCard';
import { ViewInsightsBtn } from '@common/ViewInsightsBtn/ViewInsightsBtn';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import styles from './ReputationAnalysis.module.scss';

export interface ReputationAnalysisProps {
  state: 'unavailable' | 'empty' | 'pending' | 'ready';
  topic?: ReactNode;
  onViewInsights: () => void;
  loadingImageSrc?: string;
  isDashboardCard?: boolean;
  cardTitle?: string;
  layout?: 'panel' | 'cards';
}

export const ReputationAnalysis = ({
  state,
  topic,
  onViewInsights,
  loadingImageSrc,
  isDashboardCard = false,
  cardTitle,
  layout = 'panel',
}: ReputationAnalysisProps) => {
  if (state === 'unavailable') return null;

  const cards = layout === 'cards';
  let content: ReactNode;

  if (state === 'pending') {
    content = (
      <div className={styles.emptySection}>
        {loadingImageSrc && <img className={styles.emptyImage} src={loadingImageSrc} alt="loading..." />}
        <Text type={TextTypes.textIntro} fontWeight={FontWeights.bold}>
          Insights on the way
        </Text>
        <Text>Your reputation analysis is in progress and will be ready soon. Check back later for updates.</Text>
      </div>
    );
  }

  if (state === 'ready') {
    content = (
      <>
        {(cards || (!cardTitle && !isDashboardCard)) && (
          <Text
            type={cards ? TextTypes.textIntro : TextTypes.heading3}
            fontWeight={FontWeights.bold}
            textAlign={cards ? undefined : 'center'}
            className={cards ? undefined : styles.title}
          >
            Your current overall reputation analysis
          </Text>
        )}
        {topic}
        {cards ? (
          <div className={styles.cardActions}>
            <ViewInsightsBtn onViewInsights={onViewInsights} />
          </div>
        ) : (
          <ViewInsightsBtn onViewInsights={onViewInsights} />
        )}
      </>
    );
  }

  const analysis = content && (
    cards ? (
      <SurfaceCard padded className={styles.card} testId="ReputationAnalysis_Card">
        {state === 'ready' ? <div className={styles.cardContent}>{content}</div> : content}
      </SurfaceCard>
    ) : (
      <div className={styles.container}>{content}</div>
    )
  );

  return cardTitle ? <DashboardCard title={cardTitle}>{analysis}</DashboardCard> : analysis;
};
