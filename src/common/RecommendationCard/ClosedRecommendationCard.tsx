import { withChartSeriesFallback } from '@vanguard/Charts/chart-series-colors';
import { PermissionNotice } from '@common/PermissionNotice/PermissionNotice';
import { useGetRight } from '@custom-hooks/use-account-rights';
import { classNames } from '@helpers/classNames';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { Icon, IconSize } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Link } from '@vanguard/Link/Link';
import { FontWeights, Text, TextReplacements } from '@vanguard/Text/Text';
import { useIsVanguardEnvironmentProvided } from '@vanguard/VanguardEnvironment/VanguardEnvironment';
import React from 'react';
import { animated, config, useTransition } from 'react-spring';
import { RecommendationDetails } from './RecommendationDetails';

import styles from './RecommendationCard.module.scss';

export interface ClosedRecommendationCardProps {
  title: string | string[];
  noBorder?: boolean;
  ctaText?: string;
  ctaIcon?: IconNames;
  ctaOnClick?: () => void;
  details?: React.ReactNode;
  replacements?: TextReplacements;
}

export const ClosedRecommendationCard = (props: ClosedRecommendationCardProps) => {
  const { title: titleProps, ctaText, ctaOnClick, noBorder = false, ctaIcon, details, replacements } = props;

  const title: string[] = Array.isArray(titleProps) ? titleProps : [titleProps];

  const [showDetails, setShowDetails] = React.useState(false);

  const isEnvironmentProvided = useIsVanguardEnvironmentProvided();
  const hasManageReputation = useGetRight('manageReputation');
  // No provider (WordPress): the 4.0 default, the CTA. With one, rights not known = denied, as rc-webapp.
  const canManageReputation = isEnvironmentProvided ? hasManageReputation : true;

  const toggleDetails = () => {
    setShowDetails((prev) => !prev);
  };

  // Animation transitions for switching between views
  const transitions = useTransition(showDetails, {
    from: {
      opacity: 0,
      transform: 'scale(0.95)',
      height: 0,
      // height: showDetails ? "200px" : "80px",
    },
    enter: {
      opacity: 1,
      transform: 'scale(1)',
      // height: showDetails ? "200px" : "80px",
      height: 'auto',
    },
    leave: {
      opacity: 0,
      transform: 'scale(0.95)',
      // height: showDetails ? "200px" : "80px",
      position: 'absolute',
      height: 0,
    },
    config: {
      ...config.gentle,
      duration: 100, // Ensure consistent duration for all properties
    },
    immediate: false,
  });

  return (
    <div
      data-slot={'recommendation-card'}
      className={classNames(
        styles.recommendationCard,
        styles.closedCard,
        noBorder ? styles.recommendationCardNoBorder : '',
      )}
    >
      <div className={styles.animatedContainer}>
        {transitions((style, item) =>
          item && details ? (
            <animated.div
              style={{
                ...style,
                width: '100%',
                overflow: 'hidden',
              }}
              className={styles.animatedItem}
            >
              <RecommendationDetails details={details} onClose={toggleDetails} />
            </animated.div>
          ) : (
            <animated.div
              style={{
                ...style,
                width: '100%',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                overflow: 'hidden',
              }}
              className={styles.animatedItem}
            >
              <div className={styles.closedFlexContainer}>
                {/* Recommendation icon */}
                <div className={styles.iconContainer}>
                  <Icon type={IconSize.small} color={'--a1-500'} hasCircle={true} fillColor={withChartSeriesFallback('--sc-charts-01-op10')}>
                    {IconNames.rec}
                  </Icon>
                </div>

                <div className={styles.closedContentContainer}>
                  <div style={{ maxWidth: 400, display: 'flex', flexDirection: 'column' }}>
                    {title.map((t) => {
                      return (
                        <Text
                          key={t}
                          balanced
                          fontWeight={FontWeights.bold}
                          className={styles.title}
                          replacements={replacements}
                        >
                          {t}
                        </Text>
                      );
                    })}
                  </div>
                  {details ? (
                    <Link onClick={toggleDetails} iconName={IconNames.visibility}>
                      Learn more
                    </Link>
                  ) : (
                    <Link onClick={ctaOnClick} iconName={IconNames.arrowRight} newTabIcon>
                      Learn more
                    </Link>
                  )}
                </div>
              </div>

              {canManageReputation ? (
                ctaText && (
                  <Button
                    size={ButtonSizes.extraLarge}
                    onClick={ctaOnClick}
                    iconRight={ctaIcon}
                    type={ButtonTypes.shimmer}
                    replacements={replacements}
                  >
                    {ctaText}
                  </Button>
                )
              ) : (
                <PermissionNotice />
              )}
            </animated.div>
          ),
        )}
      </div>
    </div>
  );
};
