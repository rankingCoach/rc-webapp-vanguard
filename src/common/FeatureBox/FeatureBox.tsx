import { breakpoints } from '@config/breakpoints';
import { useWindowResize } from '@custom-hooks/use-window.resize';
import { classNames } from '@helpers/classNames';
import { AnimatedConditional } from '@vanguard/AnimatedConditional/AnimatedConditional';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { IconNames } from '@vanguard/Icon/IconNames';
import { List, ListElementSchema, ListType } from '@vanguard/List/List';
import { LottieAnimationLoader } from '@vanguard/LottieAnimationLoader/LottieAnimationLoader';
import { FontWeights, Text, TextReplacements, TextTypes } from '@vanguard/Text/Text';
import React from 'react';

import styles from './FeatureBox.module.scss';

type JSON = (string | Record<string, any>) & (string | undefined);

export interface FeatureBoxProps {
  title: string;
  replacements?: TextReplacements;
  animationTranslations?: Record<string, string>;
  subtitle?: string;
  boldTitle?: boolean;
  featuresList?: ListElementSchema[];
  animation: JSON | string;
  alternateRows?: boolean;
  onClick: () => void;
  btnText?: string;
  style?: React.CSSProperties;
  animationStyle?: React.CSSProperties;
  leftColumnClass?: string;
  rightColumnClass?: string;
  className?: string;
  type?: ListType;
  buttonPosition?: 'right' | 'left';
  bgAnimationIlustration?: React.ReactNode;
  buttonReplacements?: TextReplacements;
}

export const FeatureBox = (props: FeatureBoxProps) => {
  const {
    title,
    replacements,
    animationTranslations,
    boldTitle = true,
    subtitle,
    featuresList = [],
    animation,
    alternateRows,
    onClick,
    btnText,
    style,
    animationStyle,
    className,
    type = 'icon',
    leftColumnClass,
    rightColumnClass,
    buttonPosition,
    bgAnimationIlustration,
    buttonReplacements,
  } = props;

  const width = useWindowResize();

  return (
    <ComponentContainer
      data-slot={'feature-box'}
      style={style ? style : undefined}
      className={classNames(
        className,
        styles.rootLayout,
        alternateRows ? styles.alternateLayout : undefined,
        width > breakpoints.tablet ? undefined : styles.narrowLayout,
      )}
    >
      <div data-slot={'feature-box-content'} className={classNames(leftColumnClass ? leftColumnClass : '', styles.feature)}>
        <div data-slot={'feature-box-title'} className={styles.titleRow}>
          <Text
            replacements={replacements}
            type={TextTypes.heading3}
            fontWeight={boldTitle ? FontWeights.bold : FontWeights.regular}
          >
            {title}
          </Text>
        </div>
        <Text type={TextTypes.textIntro} className={styles.subtitle}>
          {subtitle}
        </Text>
        <div data-slot={'feature-box-features'} className={styles.features}>
          <List listElements={featuresList} type={type} />
        </div>
        <AnimatedConditional condition={buttonPosition == 'left'}>
          <div className={width < breakpoints.tablet ? styles.narrowAction : ''}>
            <Button
              size={ButtonSizes.extraLarge}
              type={ButtonTypes.primary}
              iconRight={IconNames.arrowRight}
              onClick={onClick}
              replacements={buttonReplacements}
            >
              {btnText}
            </Button>
          </div>
        </AnimatedConditional>
      </div>
      <div
        data-slot={'feature-box-media'}
        className={classNames(rightColumnClass, styles.featureBoxAnimationContainer)}
      >
        <div className={styles.animationFrame} style={{ width: '100%' }}>
          {bgAnimationIlustration && bgAnimationIlustration}
          {animation && (
            <div data-slot={'feature-box-animation'} style={animationStyle} className={classNames(styles.animation)}>
              <LottieAnimationLoader src={animation} translations={animationTranslations} />
            </div>
          )}
        </div>
        <AnimatedConditional className={styles.mediaAction} condition={buttonPosition == 'right'}>
          <Button
            className={styles.upsellButton}
            size={ButtonSizes.extraLarge}
            onClick={onClick}
          >
            {btnText}
          </Button>
        </AnimatedConditional>
      </div>
    </ComponentContainer>
  );
};
