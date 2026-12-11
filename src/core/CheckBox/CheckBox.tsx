import './CheckBox.scss';

import { useHover } from '@custom-hooks/use-hover';
import { FormConfigElement } from '@custom-hooks/useFormConfig';
import { classNames } from '@helpers/classNames';
import { parseCssVariable } from '@helpers/css-variables-parser';
import { CheckBoxIcon } from '@vanguard/CheckBox/CheckBoxIcon/CheckBoxIcon';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import React, { ChangeEvent, MutableRefObject, ReactNode, useEffect, useRef, useState } from 'react';
import { useFieldBinding } from '../../primitives/react/form/use-field-binding';
import { useResolvedFormConfig } from '../Form/use-resolved-form-config';
import { Text, TextReplacements } from '../Text/Text';

/**
 * Props
 * ---------------------------------------------------------------------------------------------------------------------
 */
export interface CheckBoxProps {
  label?: string | ReactNode;

  checked?: boolean;
  hovered?: boolean;
  disabled?: boolean; // @todo implement Disabled state
  intermediate?: boolean; //if true, then icon is a '-' sign

  className?: string;
  labelClassName?: string;
  backgroundColor?: string;
  inputRef?: MutableRefObject<HTMLInputElement | null>;
  formconfig?: FormConfigElement;
  /** F3: bind to the nearest <Form config>'s field of this name (no `formconfig` prop needed). */
  field?: string;
  /** F3: element index for array fields bound with `field`. */
  index?: number;
  onChange?: (e: ChangeEvent<HTMLInputElement>) => void;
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
export const CheckBox = (props: CheckBoxProps) => {
  const {
    formconfig: formconfigProp,
    field,
    index: fieldIndex,
    label,
    checked = false,
    hovered,
    intermediate = false,
    onChange,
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
  const [isChecked, setIsChecked] = useState<boolean>(checked);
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
  const [checkboxRef, setCheckboxRef] = useState(binding.inputRef ?? inputRef ?? useRef(null));

  // biome-ignore lint/correctness/useExhaustiveDependencies: item 2 behaviour-neutral refactor keeps the pre-existing dependency list (form state now read through `binding`)
  useEffect(() => {
    if (binding.inputRef) {
      binding.fieldType = 'Checkbox';
      setCheckboxRef(binding.inputRef);
    }
  }, []);

  useEffect(() => {
    if (binding.value !== undefined && binding.value !== null) {
      setIsChecked(binding.value);
    }
  }, [binding.value]);

  useEffect(() => {
    setIsChecked(checked);
  }, [checked]);

  /**
   * UI: Get Label
   */
  const getLabel = (label: string | ReactNode, isChecked: boolean) => {
    if (typeof label === 'string') {
      let color = '--n600';
      if (isChecked) {
        color = '--n900';
      }
      if (disabled) {
        color = '--n500';
      }
      return (
        <Text
          className={labelClassName}
          color={color}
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
  const onClick = () => {
    if (checkboxRef && checkboxRef.current) {
      checkboxRef.current.click(); //simulate click on the Input tag
    }
  };

  /**
   * Function: Toggle Checkbox
   */
  const toggleCheckbox = (e: React.ChangeEvent<HTMLInputElement>) => {
    setIsChecked((prev) => !prev);

    // Dispatch value to formConfig
    binding.writeScalar(!isChecked);
    if (boundViaField) binding.notifyChange();

    // Callback
    onChange && onChange(e);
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
          borderRadius: '6px',
        }}
        className={classNames('vanguard-checkbox-input-content')}
      >
        <input
          ref={checkboxRef}
          type="checkbox"
          checked={isChecked}
          disabled={disabled}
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
            isHovered={isHovered}
            hoverMode={hoverMode}
          />
        </div>
      </div>
      {label && <div className={'vanguard-checkbox-label'}>{getLabel(label, isChecked)}</div>}
    </ComponentContainer>
  );
};
