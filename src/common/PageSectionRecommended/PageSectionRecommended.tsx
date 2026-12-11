import styles from './PageSectionRecommended.module.scss';
import { PageSection, PageSectionBackground } from '@common/PageSection/PageSection';
import { justifyContentCenter, mb2, mr4, mt3, mt4, pb2 } from '@globalStyles';
import { classNames } from '@helpers/classNames';
import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { IconNames } from '@vanguard/Icon/IconNames';
import { LottieAnimationLoader, LottieAnimationType } from '@vanguard/LottieAnimationLoader/LottieAnimationLoader';
import { PageSectionWithoutTitle } from '@vanguard/PageSection';
import { StyledSVG } from '@vanguard/StyledSVG/StyledSVG';
import { FontWeights, Text, TextReplacements, TextTypes } from '@vanguard/Text/Text';
import React from 'react';
import { useComponentDefaults } from '../../vanguard-config/vanguard-config-context';
import { RecommendationBadge } from './RecommendationBadge/RecommendationBadge';

type PageSectionLayoutProps = Partial<Omit<PageSectionWithoutTitle, 'title' | 'description' | 'replacements'>>;

export type RecommendationCardProps = {
  title?: string | string[];
  description?: string | string[];
  imageUrl?: LottieAnimationType | string;
  hasBadge?: boolean;
  badgeText?: string;
  /** The tag's tone under the design language: a recommendation (default) or something that needs attention. */
  badgeTone?: 'recommendation' | 'attention';
  buttonText?: string;
  /** Rounded (pill) CTA, as on the card-layout pages; the square button stays the default. */
  buttonRounded?: boolean;
  onClick?: () => void;
  replacements?: TextReplacements;
  /** The picture column's width in px. Knob `pageSectionRecommended.pictureWidth`: classic 204, default look 132. */
  pictureWidth?: number;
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
    buttonRounded,
    title,
    replacements,
    children,
    pictureWidth = 132,
    ...pageSectionProps
  } = props;
  // An empty `imageUrl` has nothing to draw, so it gets no picture column: Vanguard's `lottieAnimation` (the listings
  // promo's picture) is an empty string.
  const hasPicture = !!imageUrl;
  // Design language (SWP-08 note 7): a white card in place of the frosted section, the ribbon a flat warning tag above
  // the title, the button round. With the switch off the section renders as before.
  const hasDesignLanguage = useHasDesignLanguageAttribute();
  // A caller that sets a transparent background wraps the block in its own card (SurfaceCard): under the design
  // language that card is the one surface, the block adds none of its own (P36, SWP-35)
  const callerProvidesSurface = pageSectionProps.background === PageSectionBackground.transparent;

  return (
    <PageSection
      testId={testId}
      background={PageSectionBackground.frostedGlass}
      {...pageSectionProps}
      className={classNames(
        pageSectionProps.className,
        hasDesignLanguage && (callerProvidesSurface ? styles.inCallerSurface : styles.cardSurface),
      )}
    >
      {hasBadge && !hasDesignLanguage && <RecommendationBadge testId={`${testId}_Badge`} title={badgeText} />}

      <div
        data-slot={'page-section-recommended'}
        className={classNames(
          styles.container,
          hasBadge && !hasDesignLanguage ? mt4 : undefined,
          hasBadge && !hasPicture && !hasDesignLanguage && styles.textClearOfBadge,
        )}
      >
        {hasPicture && (
          <div
            data-slot={'page-section-recommended-image'}
            className={classNames(justifyContentCenter, mr4, hasDesignLanguage && styles.picture)}
            style={{ maxWidth: pictureWidth, minWidth: pictureWidth }}
          >
            {typeof imageUrl === 'string' ? <StyledSVG src={imageUrl} /> : <LottieAnimationLoader src={imageUrl} />}
          </div>
        )}

        <div data-slot={'page-section-recommended-content'}>
          {hasBadge && hasDesignLanguage && (
            <div className={styles.tagRow}>
              <RecommendationBadge testId={`${testId}_Badge`} title={badgeText} variant={'tag'} tone={badgeTone} />
            </div>
          )}
          {title && (
            <div data-slot={'page-section-recommended-title'} className={classNames(mb2)}>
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
                  className={classNames(mb2)}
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
                <Text key={textElement + index} className={classNames(pb2)} replacements={replacements}>
                  {textElement}
                </Text>
              );
            })
          ) : (
            <Text className={classNames(pb2)} replacements={replacements}>
              {description}
            </Text>
          )}

          {buttonText && (
            <Button
              size={ButtonSizes.extraLarge}
              testId={`${testId}_Button`}
              type={ButtonTypes.primary}
              iconRight={IconNames.arrowRight}
              rounded={buttonRounded || hasDesignLanguage}
              onClick={onClick}
              replacements={replacements}
            >
              {buttonText}
            </Button>
          )}

          {children && (
            <div data-slot={'page-section-recommended-children'} className={mt3}>
              {children}
            </div>
          )}
        </div>
      </div>
    </PageSection>
  );
};
