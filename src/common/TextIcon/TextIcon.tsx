import { classNames } from '@helpers/classNames';
import { escapeHtmlText } from '@helpers/escape-html-text';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { Icon, IconSize } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { FontWeights, Text, TextReplacements, TextTypes } from '@vanguard/Text/Text';
import React from 'react';

import styles from './TextIcon.module.scss';

export interface TextIconProps {
  children?: string;
  iconColor?: string;
  iconSize?: IconSize;
  verticalAlign?: 'start' | 'center';
  icon: IconNames;
  iconCircleSize?: number;
  iconHasCircle?: boolean;
  iconFillColor?: string;
  iconForceSize?: number | string;
  iconRotating?: boolean;
  translate?: boolean;
  /** The caller supplies complete text, including any already-resolved translation. */
  plainText?: boolean;
  textType?: TextTypes;
  fontWeight?: FontWeights;
  textTight?: boolean;
  textColor?: null | string;
  testId?: string;
  replacements?: TextReplacements;
  className?: string;
  maxWidth?: string;
  ellipsis?: boolean;
}

export const TextIcon = (props: TextIconProps) => {
  const {
    testId,
    children,
    icon,
    iconColor,
    verticalAlign = 'center',
    iconSize = IconSize.large,
    iconHasCircle,
    iconFillColor,
    iconRotating,
    iconCircleSize,
    iconForceSize,
    translate,
    plainText = false,
    fontWeight,
    textType,
    textTight,
    textColor,
    replacements,
    className,
    ellipsis,
    maxWidth,
  } = props;

  /**
   * Classes
   */
  function getContainerClasses() {
    if (verticalAlign === 'start') {
      return styles.alignStart;
    } else {
      return styles.alignCenter;
    }
  }

  function getIconClasses() {
    if (verticalAlign === 'start' && iconSize === IconSize.small) {
      return styles.smallIcon;
    } else {
      return undefined;
    }
  }

  /**
   * Return view
   */
  return (
    <ComponentContainer
      data-slot={'text-icon'}
      testId={testId}
      key={children}
      className={classNames(styles.container, getContainerClasses())}
      style={maxWidth ? { maxWidth: maxWidth } : {}}
    >
      <Icon
        hasCircle={iconHasCircle}
        circleSize={iconCircleSize}
        forceSize={iconForceSize}
        testId={'icon'}
        type={iconSize}
        spin={iconRotating}
        fillColor={iconFillColor}
        color={iconColor ? iconColor : '--n400'}
        className={classNames(styles.icon, getIconClasses())}
      >
        {icon}
      </Icon>

      <Text
        textTight={textTight}
        fontWeight={fontWeight}
        replacements={plainText ? undefined : replacements}
        type={textType}
        color={textColor ? textColor : undefined}
        translate={plainText ? false : translate}
        className={className}
        ellipsis={ellipsis}
      >
        {plainText ? escapeHtmlText(children || '—') : children == '' || !children ? '&#8212;' : children}
      </Text>
    </ComponentContainer>
  );
};
