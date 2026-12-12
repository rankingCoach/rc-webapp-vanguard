import styles from './WebReputationVsCompetitors.module.scss';
import { StarAverage } from '@common/StarAverage/StarAverage';
import type { ReactNode } from 'react';
import { FontWeights, Text } from '@vanguard/Text/Text';
import { Render } from '@vanguard/Render/Render';
import { Skeleton, SkeletonTypes } from '@vanguard/Skeleton/Skeleton';
import { StyledSVG } from '@vanguard/StyledSVG/StyledSVG';
import { DashboardCard } from '@common/DashboardCard/DashboardCard';
import { ViewInsightsBtn } from '@common/ViewInsightsBtn/ViewInsightsBtn';

export interface WebReputationVsCompetitorsProps {
  ownRating: number;
  bestInClassRating: number;
  crownImageSrc?: string;
  onViewInsights?: () => void;
  isLoading: boolean;
  isInline?: boolean;
  isRowLayout?: boolean;
}

export const WebReputationVsCompetitors = (props: WebReputationVsCompetitorsProps) => {
  const {
    isLoading,
    ownRating,
    bestInClassRating,
    crownImageSrc,
    onViewInsights,
    isInline = false,
    isRowLayout = false,
  } = props;

  if (isLoading) {
    return <LoadingState isInline={isInline} isRowLayout={isRowLayout} />;
  }

  return (
    <Wrapper isInline={isInline}>
      {!isInline && <span />}

      <div
        className={`${styles.content} ${isInline ? styles.inlineContent : ''} ${
          isRowLayout ? styles.rowLayoutContent : ''
        }`}
      >
        <div className={`${styles.row} ${isInline ? styles.inlineRow : ''} ${isRowLayout ? styles.rowLayoutItem : ''}`}>
          {isInline ? (
            <div className={`${styles.inlineCrownContainer} ${isRowLayout ? styles.rowLayoutCrownContainer : ''}`}>
              <Render if={ownRating > bestInClassRating}>
                <StyledSVG width="24" height="24" src={crownImageSrc} />
              </Render>
              <Text fontWeight={FontWeights.bold}>{'Your avg. rating'}</Text>
            </div>
          ) : (
            <>
              <Render if={ownRating > bestInClassRating}>
                <StyledSVG width="48" height="48" src={crownImageSrc} />
              </Render>
              <Text fontWeight={FontWeights.bold}>{'Your avg. rating'}</Text>
            </>
          )}
          <div className={styles.rating}>
            <StarAverage
              value={ownRating}
              valueColor={'--fn-fg'}
              starColor={ownRating >= bestInClassRating ? '--s400' : ownRating < 3 ? '--e500' : '--a2900'}
              valueSize={isInline ? 20 : 28}
              starSize={isInline ? 18 : 24}
              testId={'web-reputation-vs-competitors-own-rating'}
            />
          </div>
        </div>

        {!isInline && <div className={styles.hr}></div>}

        <div className={`${styles.row} ${isInline ? styles.inlineRow : ''} ${isRowLayout ? styles.rowLayoutItem : ''}`}>
          {isInline ? (
            <div className={`${styles.inlineCrownContainer} ${isRowLayout ? styles.rowLayoutCrownContainer : ''}`}>
              <Render if={ownRating <= bestInClassRating}>
                <StyledSVG width="24" height="24" src={crownImageSrc} />
              </Render>
              <Text allowNewLines={false} textWrap={isRowLayout ? 'no-wrap' : undefined} fontWeight={FontWeights.bold}>
                {'Best In Class rating'}
              </Text>
            </div>
          ) : (
            <>
              <Render if={ownRating <= bestInClassRating}>
                <StyledSVG width="48" height="48" src={crownImageSrc} />
              </Render>
              <Text allowNewLines={false} textWrap={isRowLayout ? 'no-wrap' : undefined} fontWeight={FontWeights.bold}>
                {'Best In Class rating'}
              </Text>
            </>
          )}
          <div className={styles.rating}>
            <StarAverage
              value={bestInClassRating}
              valueColor={'--fn-fg'}
              starColor={'--s400'}
              valueSize={isInline ? 20 : 28}
              starSize={isInline ? 18 : 24}
              testId={'web-reputation-vs-competitors-best-in-class-rating'}
            />
          </div>
        </div>
      </div>
      {!isInline && onViewInsights && <ViewInsightsBtn onViewInsights={onViewInsights} />}
    </Wrapper>
  );
};

const Wrapper = (props: { children: ReactNode; isInline?: boolean }) => {
  if (props.isInline) {
    return <div className={`${styles.inlineContainer}`}>{props.children}</div>;
  }

  return (
    <DashboardCard
      title="Comparison with Best in class"
      infoIconProps={{
        message:
          "The score evaluates your business's online reputation by considering factors such as high ratings, review volume, recent feedback, detailed reviews, and response rates. For a more detailed breakdown, visit full insights.",
      }}
    >
      <div className={styles.container}>{props.children}</div>
    </DashboardCard>
  );
};

export const LoadingState = ({ isInline, isRowLayout }: { isInline?: boolean; isRowLayout?: boolean } = {}) => {
  if (isInline) {
    return (
      <div className={`${styles.inlineContainer} ${isRowLayout ? styles.rowLayoutContainer : ''}`}>
        <div className={`${styles.inlineLoadingContainer} ${isRowLayout ? styles.rowLayoutLoadingContainer : ''}`}>
          <Skeleton height={24} width={24} type={SkeletonTypes.circle} />
          <Skeleton height={40} width={'100%'} />
        </div>
      </div>
    );
  }

  return (
    <Wrapper>
      <Skeleton height={48} width={48} type={SkeletonTypes.circle} />
      <Skeleton height={66} width={'100%'} />
      <span />
      <Skeleton height={73} width={'100%'} />
      <span />
      <Skeleton height={32} width={168} color={'dark'} />
    </Wrapper>
  );
};
