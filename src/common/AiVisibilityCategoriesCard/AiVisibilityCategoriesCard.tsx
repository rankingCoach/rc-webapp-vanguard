import styles from './AiVisibilityCategoriesCard.module.scss';
import { PercentageDisplay } from '@common/PercentageDisplay/PercentageDisplay';
import { ComponentContainer } from '@vanguard/ComponentContainer';
import { Icon, IconNames, IconSize } from '@vanguard/Icon';
import { ProgressBar } from '@vanguard/ProgressBar';
import { StyledSVG } from '@vanguard/StyledSVG/StyledSVG';
import { FontWeights, Text, type TextReplacements, TextTypes } from '@vanguard/Text/Text';
import { useEffect, useState } from 'react';
import { getStatusByPercentage } from './getStatusByPercentage';

const SCORE_COLORS = {
  Bad: { color: 'var(--e500)', tagBackground: 'var(--e100)' },
  Unstable: { color: '#E14D12', tagBackground: '#FFF6F1' },
  Stable: { color: 'var(--w500)', tagBackground: 'var(--w100)' },
  Good: { color: '#259A87', tagBackground: '#F3FAF8' },
  Excellent: { color: 'var(--s500)', tagBackground: 'var(--s100)' },
};

const SCORE_ANIMATION_DURATION_MS = 500;
const SCORE_ANIMATION_INTERVAL_MS = 40;

export interface AiVisibilityCategoriesCardProps {
  title: string;
  description: string;
  imageSrc?: string;
  score: number;
  summary: string;
  summaryReplacements?: TextReplacements;
  recommendationsCount?: number;
  onRecommendationsClick?: () => void;
}

export const AiVisibilityCategoriesCard = ({
  title,
  description,
  imageSrc,
  score,
  summary,
  summaryReplacements,
  recommendationsCount = 0,
  onRecommendationsClick,
}: AiVisibilityCategoriesCardProps) => {
  const status = getStatusByPercentage(score);
  const { color, tagBackground } = SCORE_COLORS[status];
  const [animatedPercentage, setAnimatedPercentage] = useState(0);

  useEffect(() => {
    setAnimatedPercentage(0);
    if (!Number.isFinite(score)) return;

    const steps = Math.floor(SCORE_ANIMATION_DURATION_MS / SCORE_ANIMATION_INTERVAL_MS);
    const stepSize = score / steps;
    let currentStep = 0;
    const intervalId = setInterval(() => {
      currentStep += 1;
      if (currentStep === steps) {
        setAnimatedPercentage(score);
        clearInterval(intervalId);
      } else {
        setAnimatedPercentage(Math.round(stepSize * currentStep));
      }
    }, SCORE_ANIMATION_INTERVAL_MS);

    return () => clearInterval(intervalId);
  }, [score]);

  return (
    <ComponentContainer className={styles.card}>
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          {imageSrc ? <StyledSVG className={styles.image} src={imageSrc} /> : null}
          <div className={styles.titleWrapper}>
            <Text type={TextTypes.textHelp} fontWeight={FontWeights.bold}>
              {title}
            </Text>
            <Text type={TextTypes.textCaption} color="var(--fn-fg-lightest)">
              {description}
            </Text>
          </div>
        </div>
      </div>

      <ProgressBar progressValue={animatedPercentage} color={color} height="4px" />

      <div className={styles.scoreSection}>
        <div className={styles.scoreAndDescription}>
          <div className={styles.scoreValue}>
            <PercentageDisplay percentage={animatedPercentage} color={color} size={'medium'} />
            <div className={styles.tag} style={{ backgroundColor: tagBackground }}>
              <Text type={TextTypes.textCaption} fontWeight={FontWeights.bold} color={color}>
                {status}
              </Text>
            </div>
          </div>
          {summary && (
            <Text
              type={TextTypes.textCaption}
              color="var(--fn-fg-lightest)"
              translate={!!summaryReplacements}
              replacements={summaryReplacements}
            >
              {summary}
            </Text>
          )}
        </div>
        {recommendationsCount > 0 && (
          <button
            className={styles.recommendationTag}
            onClick={onRecommendationsClick}
            type="button"
            data-testid="ai-visibility-category-recommendations"
          >
            <Icon type={IconSize.small} color="var(--vgk-role-accent, var(--p500, light-dark(#006a85, #358cff)))">
              {IconNames.rec}
            </Icon>
            <Text
              type={TextTypes.textCaption}
              textWrap={'no-wrap'}
              replacements={{ recommendationsCount: recommendationsCount }}
              // One key, two values: the singular text, and its MANY value for any other count.
              context={recommendationsCount === 1 ? 'one' : 'other'}
            >
              {'%recommendationsCount% Recommendation'}
            </Text>
          </button>
        )}
      </div>
    </ComponentContainer>
  );
};
