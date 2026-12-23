import styles from './PageSectionRecommended.module.scss';
import { PageSection, PageSectionBackground } from '@common/PageSection/PageSection';
import { classNames } from '@helpers/classNames';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { IconNames } from '@vanguard/Icon/IconNames';
import { LottieAnimationLoader, LottieAnimationType } from '@vanguard/LottieAnimationLoader/LottieAnimationLoader';
import { PageSectionWithoutTitle } from '@vanguard/PageSection';
import { StyledSVG } from '@vanguard/StyledSVG/StyledSVG';
import { FontWeights, Text, TextReplacements, TextTypes } from '@vanguard/Text/Text';
import React from 'react';
import { useComponentDefaults } from '../../vanguard-config/vanguard-config-context';
import { RecommendationBadge } from './RecommendationBadge/RecommendationBadge';

type PageSectionLayoutProps = Partial<
  Omit<PageSectionWithoutTitle, 'title' | 'description' | 'replacements' | 'background' | 'noDefaultPadding'>
>;

export type RecommendationCardProps = {
  title?: string | string[];
  description?: string | string[];
  imageUrl?: LottieAnimationType | string;
  hasBadge?: boolean;
  badgeText?: string;
  /** The label's tone: a recommendation (default, the pill "Recommended") or something that needs attention. */
  badgeTone?: 'recommendation' | 'attention';
  buttonText?: string;
  /** @deprecated No effect: the button is always a pill. */
  buttonRounded?: boolean;
  onClick?: () => void;
  replacements?: TextReplacements;
  /** The picture column's width in px. Knob `pageSectionRecommended.pictureWidth`: 132. */
  pictureWidth?: number;
  /**
   * `transparent`: the caller's own card is the surface, so the block has no fill, shadow or corners, only its padding.
   * Every other value gives the white card.
   */
  background?: PageSectionBackground;
  /** @deprecated No effect: the block always has its own padding, so a card around it should have none. */
  noDefaultPadding?: boolean;
} & PageSectionLayoutProps;

export const PageSectionRecommended = (inProps: RecommendationCardProps) => {
  const props = useComponentDefaults('PageSectionRecommended', inProps);
  const {
    testId = 'PageSectionRecommended',
    onClick,
    hasBadge = true,
    badgeText = 'Recommendation',
    badgeTone,
    imageUrl,
    description,
    buttonText,
    buttonRounded: _buttonRounded,
    title,
    replacements,
    children,
    pictureWidth = 132,
    ...pageSectionProps
  } = props;
  // An empty `imageUrl` has nothing to draw, so it gets no picture column: Vanguard's `lottieAnimation` (the listings
  // promo's picture) is an empty string.
  const hasPicture = !!imageUrl;
  // A caller that sets a transparent background wraps the block in its own card (SurfaceCard): that card is the one
  // surface, the block adds none of its own (P36, SWP-35)
  const callerProvidesSurface = pageSectionProps.background === PageSectionBackground.transparent;

  return (
    <PageSection
      testId={testId}
      {...pageSectionProps}
      background={PageSectionBackground.transparent}
      noDefaultPadding
      className={classNames(
        pageSectionProps.className,
        callerProvidesSurface ? styles.inCallerSurface : styles.cardSurface,
      )}
    >
      <div data-slot={'page-section-recommended'} className={styles.container}>
        {hasPicture && (
          <div
            data-slot={'page-section-recommended-image'}
            className={styles.picture}
            style={{ maxWidth: pictureWidth, minWidth: pictureWidth }}
          >
            {typeof imageUrl === 'string' ? <StyledSVG src={imageUrl} /> : <LottieAnimationLoader src={imageUrl} />}
          </div>
        )}

        <div data-slot={'page-section-recommended-content'} className={styles.content}>
          {hasBadge && (
            <div className={styles.tagRow}>
              <RecommendationBadge testId={`${testId}_Badge`} title={badgeText} tone={badgeTone} />
            </div>
          )}
          {title && (
            <div data-slot={'page-section-recommended-title'} className={styles.recommendedTitle}>
              {Array.isArray(title) ? (
                title?.map((textElement: string, index: number) => {
                  return (
                    <Text
                      key={textElement + index}
                      type={TextTypes.textIntro}
                      fontWeight={FontWeights.bold}
                      replacements={replacements}
                    >
                      {textElement}
                    </Text>
                  );
                })
              ) : (
                <Text
                  className={styles.titleText}
                  type={TextTypes.textIntro}
                  fontWeight={FontWeights.bold}
                  replacements={replacements}
                >
                  {title}
                </Text>
              )}
            </div>
          )}

          {description && Array.isArray(description) ? (
            description?.map((textElement: string, index: number) => {
              return (
                <Text key={textElement + index} className={styles.descriptionText} replacements={replacements}>
                  {textElement}
                </Text>
              );
            })
          ) : (
            <Text className={styles.descriptionText} replacements={replacements}>
              {description}
            </Text>
          )}

          {buttonText && (
            <Button
              size={ButtonSizes.extraLarge}
              testId={`${testId}_Button`}
              type={ButtonTypes.primary}
              iconRight={IconNames.arrowRight}
              rounded
              textWrap="wrap"
              onClick={onClick}
              replacements={replacements}
            >
              {buttonText}
            </Button>
          )}

          {children && (
            <div data-slot={'page-section-recommended-children'} className={styles.childrenContent}>
              {children}
            </div>
          )}
        </div>
      </div>
    </PageSection>
  );
};
