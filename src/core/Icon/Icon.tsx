import { useDynamicImport } from '@custom-hooks/use-dynamic-import/use-dynamic-import';
import { classNames } from '@helpers/classNames';
import { applyOpacity, parseColor } from '@helpers/color-helpers';
import { useIsDefaultVanguardLook } from '@helpers/is-design-language';
import { StyledSVG } from '@vanguard/StyledSVG/StyledSVG';
import React, { MutableRefObject } from 'react';

import styles from './Icon.module.scss';
import { IconNames } from './IconNames';

export enum IconSize {
  small = 'small',
  large = 'large',
}

export interface IconProps {
  children: IconNames | null;
  role?: 'button';
  spin?: boolean;
  type?: IconSize;
  className?: string;
  svgClassName?: string;
  color?: string;
  hoverColor?: string;
  fillColor?: string;
  hasCircle?: boolean;
  circleSize?: number;
  /** `false` draws the circle as a plain disc, without the 2px line and the 2px padding around the icon. */
  circleBorder?: boolean;
  icnRef?: MutableRefObject<HTMLDivElement>;
  style?: React.CSSProperties;
  onClick?: (e?: any) => void;
  testId?: string;
  forceSize?: number | string;
  fillOpacity?: number;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
}

export const Icon = (props: IconProps) => {
  const {
    style,
    children,
    svgClassName = '',
    className = '',
    onClick,
    role,
    icnRef,
    hasCircle,
    testId,
    forceSize,
    circleSize,
    circleBorder = true,
    spin,
    onMouseEnter,
    onMouseLeave,
  } = props;

  const defaultLookCircle = useIsDefaultVanguardLook() && hasCircle;
  let { type, color, fillColor, hoverColor, fillOpacity } = props;
  let extraStyles: React.CSSProperties & { '--vanguard-icon-circle-paint'?: string } = {
    display: 'inlineBlock',
    flexShrink: 0,
  };

  if (!type) type = IconSize.small;

  if (color) {
    // add support for css vars
    color = parseColor(color);
  } else {
    color = 'var(--n900)';
  }

  if (hoverColor) {
    // add support for css vars
    hoverColor = parseColor(hoverColor);
  } else {
    hoverColor = color;
  }

  if (hasCircle) {
    let circleInk = color;
    extraStyles = {
      ...extraStyles,
      border: `2px solid ${color}`,
      padding: 2,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: '50%',
      height: circleSize ? circleSize : 'auto',
      width: circleSize ? circleSize : 'auto',
    };
    if (fillColor) {
      fillColor = parseColor(fillColor);
      const fillColorWithOpacity = fillOpacity ? applyOpacity(fillColor, fillOpacity) : fillColor;
      circleInk = fillColorWithOpacity;
      extraStyles = {
        ...extraStyles,
        backgroundColor: fillColorWithOpacity,
        border: `2px solid ${fillColorWithOpacity}`,
        // backgroundClip: "padding-box", // Ensures the background color doesn't bleed into the border
      };
    }
    if (defaultLookCircle) {
      // The alias can become invalid if it contains an absent host variable. Resolve the fallback at the paint read.
      extraStyles['--vanguard-icon-circle-paint'] = circleInk;
      if (fillColor) {
        extraStyles.border = '2px solid var(--vanguard-icon-circle-paint, var(--vgk-role-tint))';
        extraStyles.backgroundColor = 'var(--vanguard-icon-circle-paint, var(--vgk-role-tint))';
      } else {
        extraStyles.border = '2px solid var(--vanguard-icon-circle-paint, currentColor)';
      }
    }
  }
  const height = type === IconSize.small ? 16 : 24;
  const postfix = type === IconSize.small ? '' : '-1';

  const { SvgIcon, loading, error } = useDynamicImport(`icons/Icon-${children}${postfix}.svg`);
  if (error) {
    console.log(`Error loading icon ${children} with path icons/Icon-${children}${postfix}`);
  }

  if (!SvgIcon) {
    return null;
  }

  return (
    <span
      data-testid={testId}
      data-slot={'icon'}
      data-icon={children ?? undefined}
      data-size={type}
      onClick={onClick}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      className={classNames(className, spin ? styles.spin : '')}
      role={role}
      ref={icnRef as any}
      style={{
        ...style,
        ...extraStyles,
        ...(hasCircle && !circleBorder ? { border: 0, padding: 0 } : undefined),
        // border:'1px solid red',
        // width: height,
        // height: height,
        display: 'flex',
      }}
    >
      <StyledSVG
        role={'figure'}
        testid={testId ? `${testId}-svg` : undefined}
        hovercolor={hoverColor}
        className={svgClassName}
        width={forceSize ? forceSize : height}
        height={forceSize ? forceSize : height}
        color={color}
        src={SvgIcon}
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
      />
    </span>
  );
};
