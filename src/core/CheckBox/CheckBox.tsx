import './CheckBox.scss';

import { useHover } from '@custom-hooks/use-hover';
import { useLayoutEffect } from '@custom-hooks/use-layout-effect';
import { FormConfigElement } from '@custom-hooks/useFormConfig';
import { classNames } from '@helpers/classNames';
import { parseCssVariable } from '@helpers/css-variables-parser';
import { useIsDefaultVanguardLook } from '@helpers/is-design-language';
import { CheckBoxIcon } from '@vanguard/CheckBox/CheckBoxIcon/CheckBoxIcon';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import React, {
  type ChangeEvent,
  type KeyboardEvent,
  type MouseEventHandler,
  type MutableRefObject,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  type ChangeDetails,
  type CheckedChangeHandler,
  detailsFromEvent,
  type NonCancelableChangeDetails,
  withoutCancel,
} from '../../primitives/core/change-details';
import { useFieldBinding } from '../../primitives/react/form/use-field-binding';
import { useResolvedFormConfig } from '../Form/use-resolved-form-config';
import { Text, TextReplacements } from '../Text/Text';

/**
 * Props
 * ---------------------------------------------------------------------------------------------------------------------
 */
export interface CheckBoxProps {
  label?: string | ReactNode;

  /** Omit to use the form binding or uncontrolled state. */
  checked?: boolean;
  /** Initial uncontrolled state. */
  defaultChecked?: boolean;
  hovered?: boolean;
  disabled?: boolean; // @todo implement Disabled state
  /** Shows and exposes the mixed state when the checkbox is checked. */
  intermediate?: boolean;

  className?: string;
  labelClassName?: string;
  backgroundColor?: string;
  inputRef?: MutableRefObject<HTMLInputElement | null>;
  formconfig?: FormConfigElement;
  /** F3: bind to the nearest <Form config>'s field of this name (no `formconfig` prop needed). */
  field?: string;
  /** F3: element index for array fields bound with `field`. */
  index?: number;
  /** Reports a press. Canceling prevents the internal state and form updates. */
  onCheckedChange?: CheckedChangeHandler<ChangeDetails<'press'>>;
  testId?: string;
  /**
   * @internal
   * @remarks
   * @private
   * Only used by AvatarCheckbox
   * DO not used outside
   */
  _size?: 'small' | 'large';
  /**
   * @internal
   * @remarks
   * @private
   * Only used by AvatarCheckbox
   * DO not used outside
   */
  _hoverMode?: 'border' | 'check';
  translate?: boolean;
  replacements?: TextReplacements;
  labelWordBreak?: 'initial' | 'break-all' | 'break-word';
}

/**
 * Component
 * ---------------------------------------------------------------------------------------------------------------------
 */
export const CheckBox = (props: CheckBoxProps) => <CheckBoxControl {...props} />;

/** Props of the WordPress 4.0 export. */
export interface WordPressCheckBoxProps extends Omit<CheckBoxProps, 'defaultChecked' | 'onCheckedChange'> {
  onChange?: (event: ChangeEvent<HTMLInputElement>) => void;
}

export const WordPressCheckBox = ({ onChange, ...props }: WordPressCheckBoxProps) => (
  <CheckBoxControl {...props} legacy onLegacyChange={onChange} />
);

/** @internal The WordPress and AvatarCheckbox adapters share this control. */
export const CheckBoxControl = (
  props: CheckBoxProps & {
    legacy?: boolean;
    onLegacyChange?: WordPressCheckBoxProps['onChange'];
    onCheckedCommit?: CheckedChangeHandler<NonCancelableChangeDetails<'press'>>;
  },
) => {
  const {
    formconfig: formconfigProp,
    field,
    index: fieldIndex,
    label,
    checked,
    defaultChecked = false,
    hovered,
    intermediate = false,
    onCheckedChange,
    onCheckedCommit,
    legacy = false,
    onLegacyChange,
    className,
    inputRef,
    labelClassName,
    labelWordBreak,
    disabled,
    testId,
    translate,
    replacements,
    _size = 'large',
    _hoverMode = 'border',
  } = props;
  // F3: explicit formconfig (legacy) or `field` resolved from the nearest Form's context.
  const formconfig = useResolvedFormConfig(formconfigProp, field, fieldIndex);

  let { backgroundColor } = props;

  // F1: form writes go through the binding seam (plain setStateValue, as before; no Form notification, as before).
  const binding = useFieldBinding(formconfig);
  // F3: bound via `field` (not a legacy formconfig prop) -> also report to the Form (the legacy quirk stays legacy-only).
  const boundViaField = !formconfigProp && Boolean(formconfig);
  const ref = useRef(null);
  const [localChecked, setLocalChecked] = useState(legacy ? (checked ?? false) : defaultChecked);
  const boundChecked = binding.value;
  const uncontrolledChecked = boundChecked == null ? localChecked : Boolean(boundChecked);
  const isChecked = legacy ? localChecked : checked === undefined ? uncontrolledChecked : Boolean(checked);
  const isMixed = isChecked && intermediate;
  const forwardedClick = useRef<MouseEvent | null>(null);
  const spaceReleased = useRef(false);
  const [isHovered, setIsHovered] = useState<boolean | undefined>(hovered);
  const checkIsHovered = useHover(ref);

  useEffect(() => {
    const isHovered = hovered !== undefined && hovered;
    setIsHovered(isHovered ? isHovered : checkIsHovered);
  }, [checkIsHovered, hovered]);
  const size = _size;
  const hoverMode = _hoverMode ?? 'border';
  if (backgroundColor) {
    backgroundColor = parseCssVariable(backgroundColor);
  }
  /**
   * FormConfig
   */
  const localInputRef = useRef<HTMLInputElement>(null);
  const [checkboxRef, setCheckboxRef] = useState(binding.inputRef ?? inputRef ?? localInputRef);

  useLayoutEffect(() => {
    const input = checkboxRef.current;
    if (input) input.indeterminate = isMixed;
  }, [checkboxRef, isMixed]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: item 2 behaviour-neutral refactor keeps the pre-existing dependency list (form state now read through `binding`)
  useEffect(() => {
    if (binding.inputRef) {
      binding.fieldType = 'Checkbox';
      setCheckboxRef(binding.inputRef);
    }
  }, []);

  useEffect(() => {
    if (legacy && boundChecked != null) {
      setLocalChecked(boundChecked);
    }
  }, [boundChecked, legacy]);

  useEffect(() => {
    if (legacy) setLocalChecked(checked ?? false);
  }, [checked, legacy]);

  /**
   * UI: Get Label
   */
  const defaultLook = useIsDefaultVanguardLook();
  const labelInk = defaultLook
    ? disabled
      ? 'var(--n500, var(--vanguard-checkbox-label-muted))'
      : isChecked
        ? 'var(--n900, var(--vanguard-checkbox-label-ink))'
        : 'var(--n600, var(--vanguard-checkbox-label-muted))'
    : disabled
      ? '--n500'
      : isChecked
        ? '--n900'
        : '--n600';

  const getLabel = (label: string | ReactNode) => {
    if (typeof label === 'string') {
      return (
        <Text
          className={labelClassName}
          color={labelInk}
          translate={translate}
          replacements={replacements}
          wordBreak={labelWordBreak}
        >
          {label}
        </Text>
      );
    }
    return <span className={labelClassName}>{label}</span>;
  };

  /**
   * Function: On Click (listens both for checkbox and label)
   */
  const onClick: MouseEventHandler<Element> = (event) => {
    const input = checkboxRef.current;
    if (!input) return;
    if (legacy) {
      input.click();
      return;
    }
    if (event.target === input) return;

    // The label and glyph forward a click to the input. Keep the initiating pointer source for its change callback.
    forwardedClick.current = event.nativeEvent;
    try {
      input.click();
    } finally {
      forwardedClick.current = null;
    }
  };

  const onKeyUp = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== ' ' || event.defaultPrevented) return;
    spaceReleased.current = true;
    setTimeout(() => {
      spaceReleased.current = false;
    }, 0);
  };

  /**
   * Function: Toggle Checkbox
   */
  const toggleCheckbox = (event: ChangeEvent<HTMLInputElement>) => {
    // Native activation clears indeterminate before React commits a change.
    if (isMixed) event.currentTarget.indeterminate = true;

    if (legacy) {
      setLocalChecked((prev) => !prev);
      binding.writeScalar(!isChecked);
      if (boundViaField) binding.notifyChange();
      onLegacyChange?.(event);
      return;
    }

    const next = event.target.checked;
    const nativeClick = event.nativeEvent as MouseEvent;
    const details = detailsFromEvent('press', forwardedClick.current ?? nativeClick) as ChangeDetails<'press'>;
    details.event = nativeClick;
    if (!forwardedClick.current && spaceReleased.current && nativeClick.detail === 0) details.source = 'keyboard';
    spaceReleased.current = false;

    onCheckedChange?.(next, details);
    if (details.canceled) return;
    if (checked === undefined) setLocalChecked(next);
    binding.writeScalar(next);
    if (boundViaField) binding.notifyChange();
    onCheckedCommit?.(next, withoutCancel(details));
  };

  /**
   * Return view
   * ---
   */
  return (
    <ComponentContainer
      innerRef={ref}
      // UI SDK part + state attributes (present-or-absent); classes and DOM unchanged.
      data-slot="checkbox"
      data-checked={isChecked ? '' : undefined}
      data-disabled={disabled ? '' : undefined}
      className={classNames(
        'vanguard-checkbox-container',
        isChecked ? 'vanguard-checkbox-checked' : '',
        disabled ? 'vanguard-checkbox-disabled' : '',
        hoverMode === 'check' ? 'hover-mode-check' : '',
        className,
      )}
      onClick={onClick}
      testId={testId}
    >
      <div
        style={{
          backgroundColor: backgroundColor,
          borderRadius: 'var(--vanguard-checkbox-content-radius, 6px)',
        }}
        className={classNames('vanguard-checkbox-input-content')}
      >
        <input
          ref={checkboxRef}
          type="checkbox"
          checked={isChecked}
          disabled={disabled}
          onKeyUp={legacy ? undefined : onKeyUp}
          className={classNames(
            'vanguard-checkbox-input',

            size === 'large' ? 'cb-size-large' : 'cb-size-small',
          )}
          onChange={(e) => {
            if (disabled) {
              return;
            }

            toggleCheckbox(e);
          }}
        />
        <div
          className={classNames(
            'vanguard-checkbox',

            size === 'large' ? 'cb-size-large' : 'cb-size-small',
          )}
        >
          <CheckBoxIcon
            isChecked={isChecked}
            intermediate={intermediate}
            size={size}
            isHovered={defaultLook && disabled ? false : isHovered}
            hoverMode={hoverMode}
          />
        </div>
      </div>
      {label && <div className={'vanguard-checkbox-label'}>{getLabel(label)}</div>}
    </ComponentContainer>
  );
};
