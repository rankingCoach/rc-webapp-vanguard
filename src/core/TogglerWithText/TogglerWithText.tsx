import { dFlex, dFlexRow, w100 } from '@globalStyles';
import { classNames } from '@helpers/classNames';
import { dataFlag } from '@helpers/data-attributes';
import { useIsDefaultVanguardLook } from '@helpers/is-design-language';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { Text } from '@vanguard/Text/Text';
import React, { Dispatch, SetStateAction, useState } from 'react';

import { detailsFromEvent, type ChangeDetails, type ValueChangeHandler } from '../../primitives/core/change-details';
import styles from './TogglerWithText.module.scss';

export interface TogglerWithTextProps {
  left: TogglerOption;
  right: TogglerOption;
  togglerState: TogglerState;
  onValueChange?: ValueChangeHandler<string, ChangeDetails<'item-press'>>;
  testId?: string;
  activeBgColor?: string;
  bgColor?: string;
  activeTextColor?: string;
  textColor?: string;
  setLeftActive?: Dispatch<SetStateAction<boolean>>;
  className?: string;
  theme?: 'square' | 'default';
}

export type TogglerState = 'left' | 'right';

export type TogglerOption =
  | {
      component?: React.ReactNode;
      value: string;
    }
  | string;

const TogglerOption = (child: TogglerOption, active: boolean, activeTextColor: string, textColor: string) => {
  const color = active ? activeTextColor : textColor;
  if (typeof child === 'string') {
    return <Text color={color}>{child}</Text>;
  }
  if (!child.component) {
    return <Text color={color}>{child.value}</Text>;
  }
  return child.component;
};

type TogglerWithTextControlProps = TogglerWithTextProps & {
  onLegacyChange?: (selection: string) => void;
};

export const TogglerWithTextControl = (props: TogglerWithTextControlProps) => {
  const {
    onValueChange,
    onLegacyChange,
    left,
    right,
    testId,
    togglerState,
    activeBgColor = '--n000',
    bgColor = '--n200',
    activeTextColor = '--n700',
    textColor = '--n500',
    setLeftActive,
    className,
    theme = 'default',
  } = props;
  const [state, setState] = useState<TogglerState>(togglerState);
  const trackColor = useIsDefaultVanguardLook()
    ? `var(${bgColor}, var(--fn-bg-var, var(--dl-tint)))`
    : `var(${bgColor})`;

  const handleOptionClick = (side: TogglerState, option: TogglerOption, event: React.MouseEvent) => {
    const selection = typeof option === 'string' ? option : option.value;
    if (onValueChange) {
      const details = detailsFromEvent('item-press', event) as ChangeDetails<'item-press'>;
      onValueChange(selection, details);
      if (details.canceled) return;
    }

    setState(side);
    setLeftActive?.(side === 'left');
    onLegacyChange?.(selection);
  };

  return (
    <ComponentContainer
      data-slot="toggler-with-text"
      data-variant={theme}
      className={classNames(
        theme == 'default' ? styles.vanguardToggler : styles.vanguardTogglerSquare,
        className ? className : '',
      )}
      style={{ backgroundColor: trackColor }}
      testId={testId}
    >
      <div data-slot="toggler-with-text-slider" className={classNames(styles.slider, dFlex, dFlexRow, w100)}>
        <div
          data-slot="toggler-with-text-left"
          data-active={dataFlag(state === 'left')}
          data-selected={dataFlag(state === 'left')}
          data-testid={'left'}
          className={classNames(state == 'left' ? styles.active : null, styles.sliderOptionLeft)}
          style={state == 'left' ? { backgroundColor: `var(${activeBgColor})` } : {}}
          onClick={(event) => handleOptionClick('left', left, event)}
        >
          {TogglerOption(left, state === 'left', activeTextColor, textColor)}
        </div>
        <div
          data-slot="toggler-with-text-right"
          data-active={dataFlag(state === 'right')}
          data-selected={dataFlag(state === 'right')}
          data-testid={'right'}
          className={classNames(state == 'right' ? styles.active : null, styles.sliderOptionRight)}
          style={state == 'right' ? { backgroundColor: `var(${activeBgColor})` } : {}}
          onClick={(event) => handleOptionClick('right', right, event)}
        >
          {TogglerOption(right, state === 'right', activeTextColor, textColor)}
        </div>
      </div>
    </ComponentContainer>
  );
};

export const TogglerWithText = (props: TogglerWithTextProps) => <TogglerWithTextControl {...props} />;
