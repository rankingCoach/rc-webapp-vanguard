import styles from './BundleBadge.module.scss';
import { classNames } from '@helpers/classNames';
import { Button, ButtonSizes } from '@vanguard/Button/Button';
import { Render } from '@vanguard/Render/Render';
import { StyledSVG } from '@vanguard/StyledSVG/StyledSVG';
import { FontWeights, Text } from '@vanguard/Text/Text';
import React from 'react';
import { CurvedText } from './CurvedText/CurvedText';

export type BundleBadgeProps = {
  percent?: string;
  features?: string[];
  centerHeadline?: string;
  buttonLabel?: string;
  onButtonClick: () => void;
  size?: number;
  className?: string;
  logo?: string;
};

export const BundleBadge = (props: BundleBadgeProps) => {
  const {
    percent,
    features,
    centerHeadline = 'Get more for less',
    buttonLabel = 'Learn more',
    onButtonClick,
    size = 240,
    className = '',
    logo,
  } = props;

  const listOfFeaturesText = features?.join(' + ') ?? '';

  return (
    <div
      data-slot={'bundle-badge'}
      className={classNames(styles.bundleBadge, className)}
      style={{ width: size, height: size }}
    >
      <div className={styles.bundleRingContainer}>
        <div className={styles.bundleRing}></div>
        <div className={styles.bundleInner}></div>

        <CurvedText
          text={'Bundle & Save %percent%'}
          replacements={{ percent: percent }}
          radius={(size - 60) / 2}
          orientation="top"
          className={styles.bundleCurvedTextTop}
        />
        <Render if={!!features && features.length > 0}>
          <CurvedText
            text={listOfFeaturesText}
            radius={(size - 20) / 2}
            orientation="bottom"
            className={styles.bundleCurvedTextBottom}
          />
        </Render>
      </div>

      <div className={styles.bundleCenter}>
        <div className={styles.bundleCenterHeader}>
          <Render if={!!logo}>
            <StyledSVG src={logo} className={styles.logoClass} width={32} height={32} />
          </Render>
          <Text className={styles.bundleHeadline} fontWeight={FontWeights.medium} color={'var(--p500, var(--bundle-badge-headline-ink))'}>
            {centerHeadline}
          </Text>
        </div>
        <Button
          className={styles.bundleBtn}
          size={ButtonSizes.medium}
          fontWeight={FontWeights.bold}
          onClick={onButtonClick}
        >
          {buttonLabel}
        </Button>
      </div>
    </div>
  );
};
