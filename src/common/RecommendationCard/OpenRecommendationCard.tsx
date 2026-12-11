import { PermissionNotice } from '@common/PermissionNotice/PermissionNotice';
import { TextIcon } from '@common/TextIcon/TextIcon';
import { useAreRightsKnown, useAreRightsLoading, useGetRight } from '@custom-hooks/use-account-rights';
import { classNames } from '@helpers/classNames';
import { AnimatedConditional } from '@vanguard/AnimatedConditional/AnimatedConditional';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { Icon, IconSize } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Render } from '@vanguard/Render/Render';
import { FontWeights, Text, TextReplacements, TextTypes } from '@vanguard/Text/Text';
import React from 'react';
import { RecommendationDetails } from './RecommendationDetails';

import styles from './RecommendationCard.module.scss';

export interface OpenRecommendationCardProps {
  title: string | string[];
  noBorder?: boolean;
  description: string;
  svgIcon?: any;
  details?: React.ReactNode;
  ctaIcon?: IconNames;
  ctaText?: string;
  ctaOnClick?: () => void;
  onClose: () => void;
  replacements?: TextReplacements;
  hideCloseButton?: boolean;
  /** Render the close (X) as a round muted Button instead of the plain icon. */
  mutedCloseButton?: boolean;
}

export const OpenRecommendationCard = (props: OpenRecommendationCardProps) => {
  const {
    title: titleProps,
    description,
    details,
    svgIcon,
    ctaText,
    ctaIcon,
    ctaOnClick,
    noBorder = false,
    onClose,
    replacements,
    hideCloseButton = false,
    mutedCloseButton = false,
  } = props;
  const title: string[] = Array.isArray(titleProps) ? titleProps : [titleProps];

  const [showDetails, setShowDetails] = React.useState(false);

  // Gated only when the host supplies rights or is loading them (the warning while loading, as rc-webapp classic);
  // standalone (no provider, nothing loading) the CTA shows, as in Vanguard 4.0.
  const areRightsKnown = useAreRightsKnown();
  const areRightsLoading = useAreRightsLoading();
  const hasManageReputation = useGetRight('manageReputation');
  const canManageReputation = areRightsKnown ? hasManageReputation : !areRightsLoading;

  const toggleDetails = () => {
    setShowDetails((prev) => !prev);
  };

  return (
    <div
      data-slot={'recommendation-card'}
      className={classNames(
        styles.recommendationCard,
        styles.openCard,
        noBorder ? styles.recommendationCardNoBorder : '',
      )}
    >
      {/* Close button */}
      <Render if={!hideCloseButton}>
        {mutedCloseButton ? (
          <div className={styles.closeButtonMuted}>
            <Button
              shape={'round'}
              testId={'recommendation-card-close'}
              type={ButtonTypes.muted}
              size={ButtonSizes.small}
              iconLeft={IconNames.close}
              iconSize={IconSize.small}
              onClick={onClose}
            />
          </div>
        ) : (
          <div className={styles.closeButton} onClick={onClose}>
            <Icon type={IconSize.small}>{IconNames.close}</Icon>
          </div>
        )}
      </Render>

      {showDetails ? (
        <RecommendationDetails details={details} onClose={toggleDetails} />
      ) : (
        <div data-slot={'recommendation-card-content'} className={styles.flexContainer}>
          <div className={styles.contentContainer}>
            {/* Recommendation badge */}
            <div data-slot={'recommendation-card-badge'} className={styles.recommendationBadge}>
              <TextIcon
                iconSize={IconSize.small}
                icon={IconNames.rec}
                verticalAlign={'center'}
                textType={TextTypes.textHelp}
                fontWeight={FontWeights.medium}
                textTight={true}
                iconColor={'--a1-500'}
              >
                Recommended
              </TextIcon>
            </div>

            <div style={{ maxWidth: 400, display: 'flex', flexDirection: 'column' }}>
              {title.map((t) => {
                return (
                  <Text
                    key={t}
                    type={TextTypes.textIntro}
                    fontWeight={FontWeights.bold}
                    className={styles.title}
                    replacements={replacements}
                  >
                    {t}
                  </Text>
                );
              })}
            </div>

            <Text className={styles.description} replacements={replacements}>
              {description}
            </Text>

            {canManageReputation ? (
              <AnimatedConditional condition={!!ctaText}>
                <Button
                  testId={'recommendation-card-cta'}
                  size={ButtonSizes.extraLarge}
                  onClick={ctaOnClick}
                  iconRight={ctaIcon}
                  type={ButtonTypes.shimmer}
                  replacements={replacements}
                >
                  {ctaText}
                </Button>
              </AnimatedConditional>
            ) : (
              <PermissionNotice />
            )}
          </div>

          <img data-slot={'recommendation-card-image'} src={svgIcon} className={styles.cardIllustration} />
        </div>
      )}

      <Render if={!!details && !showDetails}>
        <div data-slot={'recommendation-card-toggle'} className={styles.learnMoreButton} onClick={toggleDetails}>
          <TextIcon icon={IconNames.visibility} textColor="--fn-bg" iconColor="--fn-bg">
            Learn more
          </TextIcon>
        </div>
      </Render>
    </div>
  );
};
