import { PageSection, PageSectionBackground, PageSectionWithoutTitle } from '@vanguard/PageSection';
import { justifyContentCenter, mb2, mr4, mt3, mt4, pb2 } from '@globalStyles';
import { classNames } from '@helpers/classNames';
import { Button, ButtonTypes, ButtonSizes } from '@vanguard/Button/Button';
import { IconNames } from '@vanguard/Icon/IconNames';
import { LottieAnimationLoader, LottieAnimationType } from '@vanguard/LottieAnimationLoader/LottieAnimationLoader';
import { StyledSVG } from '@vanguard/StyledSVG/StyledSVG';
import { FontWeights, Text, TextReplacements, TextTypes } from '@vanguard/Text/Text';
import React from 'react';

import styles from './PageSectionRecommended.module.scss';
import { RecommendationBadge } from './RecommendationBadge/RecommendationBadge';

type PageSectionLayoutProps = Partial<Omit<PageSectionWithoutTitle, 'title' | 'description' | 'replacements'>>;

export type RecommendationCardProps = {
  title?: string | string[];
  description?: string | string[];
  imageUrl?: LottieAnimationType | string;
  hasBadge?: boolean;
  badgeText?: string;
  /** The tag's tone under rc-webapp's design language; not rendered by the classic ribbon. */
  badgeTone?: 'recommendation' | 'attention';
  buttonText?: string;
  /** Rounded (pill) CTA, as on the card-layout pages; the square button stays the default. */
  buttonRounded?: boolean;
  onClick?: () => void;
  replacements?: TextReplacements;
} & PageSectionLayoutProps;

export const PageSectionRecommended = (props: RecommendationCardProps) => {
  const {
    testId = 'PageSectionRecommended',
    onClick,
    hasBadge = true,
    badgeText = 'Recommendation',
    imageUrl,
    description,
    buttonText,
    buttonRounded,
    title,
    replacements,
    children,
    badgeTone: _badgeTone,
    ...pageSectionProps
  } = props;
  // An empty `imageUrl` has nothing to draw, so it gets no picture column: Vanguard's `lottieAnimation` (the listings
  // promo's picture) is an empty string.
  const hasPicture = !!imageUrl;

  return (
    <PageSection testId={testId} background={PageSectionBackground.frostedGlass} {...pageSectionProps}>
      {hasBadge && <RecommendationBadge testId={`${testId}_Badge`} title={badgeText} />}

      <div data-slot={'page-section-recommended'} className={classNames(
          styles.container,
          hasBadge ? mt4 : undefined,
          hasBadge && !hasPicture && styles.textClearOfBadge,
        )}>
        {hasPicture && (
          <div data-slot={'page-section-recommended-image'} className={classNames(justifyContentCenter, mr4)} style={{ maxWidth: 204, minWidth: 204 }}>
            {typeof imageUrl === 'string' ? <StyledSVG src={imageUrl} /> : <LottieAnimationLoader src={imageUrl} />}
          </div>
        )}

        <div data-slot={'page-section-recommended-content'}>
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
              rounded={buttonRounded}
              onClick={onClick}
              replacements={replacements}
            >
              {buttonText}
            </Button>
          )}

          {children && <div data-slot={'page-section-recommended-children'} className={mt3}>{children}</div>}
        </div>
      </div>
    </PageSection>
  );
};
