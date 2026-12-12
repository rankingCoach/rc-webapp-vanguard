import './Switch.scss';

import { classNames } from '@helpers/classNames';
import { dataFlag } from '@helpers/data-attributes';
import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import React, { type ChangeEventHandler, type KeyboardEventHandler, type MouseEventHandler, useRef, useState } from 'react';

import { type ChangeDetails, type CheckedChangeHandler, detailsFromEvent } from '../../primitives/core/change-details';
import { FontWeights, Text, TextReplacements, TextTypes } from '../Text/Text';

/** A boolean that can also be `'loading'` (treated as `false`). */
export type LoadingBoolean = boolean | 'loading';

/**
 * Props @todo Implement formConfig
 * ---------------------------------------------------------------------------------------------------------------------
 */
export interface SwitchProps {
  /** Controlled state. `null` and `'loading'` render unchecked. */
  checked?: LoadingBoolean | null;
  /** Initial state when `checked` is omitted. */
  defaultChecked?: boolean;
  readOnly?: boolean;

  children?: string | React.ReactNode; // Label text
  childrenWidth?: string;
  labelPos?: 'left' | 'right';
  labelColor?: string;
  labelClassName?: string;
  labelReplacements?: TextReplacements;
  labelType?: TextTypes;
  labelFontWeight?: FontWeights;
  disabled?: boolean;
  loading?: boolean;

  size?: 'small' | 'big';
  className?: string;

  /** Reports a press. Canceling keeps the previous uncontrolled state. */
  onCheckedChange?: CheckedChangeHandler<ChangeDetails<'press'>>;
  testId?: string;
}

export const Switch = ({ checked, defaultChecked = false, onCheckedChange, ...props }: SwitchProps) => {
  const [uncontrolledChecked, setUncontrolledChecked] = useState(defaultChecked);
  const spaceReleased = useRef(false);

  const onInputKeyUp: KeyboardEventHandler<HTMLInputElement> = (event) => {
    if (event.key !== ' ' || event.defaultPrevented) return;
    // The checkbox's default action dispatches a click on Space release.
    spaceReleased.current = true;
    setTimeout(() => {
      spaceReleased.current = false;
    }, 0);
  };

  const onInputChange: ChangeEventHandler<HTMLInputElement> = (event) => {
    const next = event.target.checked;
    const details = detailsFromEvent('press', event) as ChangeDetails<'press'>;
    if (spaceReleased.current && (event.nativeEvent as MouseEvent).detail === 0) details.source = 'keyboard';
    spaceReleased.current = false;

    onCheckedChange?.(next, details);
    if (checked === undefined && !details.canceled) setUncontrolledChecked(next);
  };

  const preventReadOnlyClick: MouseEventHandler<HTMLInputElement> = (event) => {
    event.preventDefault();
    const input = event.currentTarget;
    const activatedChecked = input.checked;
    // Let native cancellation restore checked. Record the click's tentative state with React before it queues a second restore.
    input.checked = activatedChecked;
  };

  return (
    <SwitchControl
      {...props}
      checked={checked === undefined ? uncontrolledChecked : checked === true}
      onInputChange={onInputChange}
      onInputClickCapture={props.readOnly ? preventReadOnlyClick : undefined}
      onInputKeyUp={onInputKeyUp}
    />
  );
};

type SwitchControlProps = Omit<SwitchProps, 'checked' | 'defaultChecked' | 'onCheckedChange'> & {
  checked: boolean;
  onInputChange?: ChangeEventHandler<HTMLInputElement>;
  onInputClick?: MouseEventHandler<HTMLInputElement>;
  onInputClickCapture?: MouseEventHandler<HTMLInputElement>;
  onInputKeyUp?: KeyboardEventHandler<HTMLInputElement>;
};

// Used by the 5.0 component and the WordPress 4.0 wrapper.
export const SwitchControl = (props: SwitchControlProps) => {
  const {
    checked,
    onInputChange,
    onInputClick,
    onInputClickCapture,
    onInputKeyUp,
    size = 'small',
    children,
    labelPos = 'right',
    labelColor,
    labelClassName,
    labelReplacements,
    testId,
    labelType,
    labelFontWeight,
    readOnly,
    disabled = false,
    loading = false,
    className = '',
  } = props;

  const designLanguage = useHasDesignLanguageAttribute();
  const textColor = disabled
    ? designLanguage
      ? 'var(--button-primary-disabled-background-color, var(--switch-disabled-label-ink, inherit))'
      : '--button-primary-disabled-background-color'
    : labelColor;

  return (
    <ComponentContainer className={'vanguard-switch'} testId={testId} data-slot={'switch-container'}>
      <label
        data-slot={'switch'}
        data-size={size}
        data-checked={dataFlag(checked)}
        data-disabled={dataFlag(disabled)}
        data-readonly={dataFlag(readOnly)}
        data-loading={dataFlag(loading)}
        style={{ color: labelColor }}
        className={classNames(
          'vanguard-switch-label',
          className,
          disabled ? 'vanguard-switch-label-disabled' : '',
          readOnly ? 'vanguard-switch-label-readonly' : '',
        )}
      >
        {labelPos === 'left' ? (
          typeof children === 'string' ? (
            <Text
              color={textColor}
              className={classNames('vanguard-switch-label-left', labelClassName)}
            >
              {children}
            </Text>
          ) : (
            children
          )
        ) : null}

        {!loading ? (
          <input
            onClick={onInputClick}
            onClickCapture={onInputClickCapture}
            data-slot={'switch-input'}
            className={`vanguard-switch-input vanguard-switch-${size}`}
            type="checkbox"
            onKeyUp={onInputKeyUp}
            onChange={(e) => {
              if (readOnly) {
                return;
              }
              onInputChange?.(e);
            }}
            checked={checked}
            disabled={disabled}
          />
        ) : (
          <div data-slot={'switch-loader'} className={classNames(`vanguard-switch-${size}`, 'loader-container')}>
            <div className={'loader-spinner'} />
          </div>
        )}

        {labelPos === 'right' ? (
          typeof children === 'string' ? (
            <Text
              disabled={readOnly}
              replacements={labelReplacements}
              type={labelType}
              fontWeight={labelFontWeight}
              color={textColor}
              className={classNames('vanguard-switch-label-right', labelClassName)}
            >
              {children}
            </Text>
          ) : (
            children
          )
        ) : null}
      </label>
    </ComponentContainer>
  );
};
