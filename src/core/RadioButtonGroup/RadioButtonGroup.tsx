import './RadioButtonGroup.scss';

import { breakpoints } from '@config/breakpoints';
import { useWindowResize } from '@custom-hooks/use-window.resize';
import { FormConfigElement, useFormConfig } from '@custom-hooks/useFormConfig';
import { classNames } from '@helpers/classNames';
import { AnimatedConditional } from '@vanguard/AnimatedConditional/AnimatedConditional';
import { Label } from '@vanguard/Label/Label';
import { Render } from '@vanguard/Render/Render';
import { FontWeights, Text, TextReplacements, TextTypes } from '@vanguard/Text/Text';
import React, { useId, useState } from 'react';

import { detailsFromEvent, type ChangeDetails, type ValueChangeHandler } from '../../primitives/core/change-details';

import { ComponentContainer } from '../ComponentContainer/ComponentContainer';
import { Form } from '../Form/Form';
import { RadioButtonControl, type RadioData } from '../RadioButton/RadioButton';

export interface RadioButtonGroupProps<ValueType = string> {
  /** `undefined` leaves the group uncontrolled. `null` selects a null-valued option if present. */
  value?: ValueType | null;
  /** Initial selection when uncontrolled. Omit it to start empty. */
  defaultValue?: ValueType | null;
  options: Array<RadioData<ValueType>>;
  groupLabel?: string;
  groupLabelNoPadding?: boolean;
  groupLabelFontWeight?: FontWeights;
  name: string;
  formClassName?: string;

  direction?: 'row' | 'column';
  theme?: 'standard' | 'bordered' | 'success';
  onValueChange?: ValueChangeHandler<ValueType, ChangeDetails<'item-press'>>;

  formconfig?: FormConfigElement;
  testId?: string;

  translate?: boolean;
  capitalizeOptions?: boolean;
  replacements?: TextReplacements;
}

export const RadioButtonGroup = <ValueType,>(props: RadioButtonGroupProps<ValueType>) => {
  const {
    formconfig,
    formClassName,
    options,
    name,
    onValueChange,
    value,
    defaultValue,
    direction,
    capitalizeOptions,
    testId,
    translate = true,
    theme = 'standard',
    replacements,
    groupLabel,
    groupLabelFontWeight = FontWeights.bold,
    groupLabelNoPadding = false,
  } = props;

  const width = useWindowResize();
  const nativeName = `${name}-${useId()}`;
  const [uncontrolledValue, setUncontrolledValue] = useState<ValueType | null | undefined>(() => defaultValue);
  const isControlled = value !== undefined;
  const selectedValue = isControlled ? value : uncontrolledValue;

  const handleOptionChange = (option: RadioData<ValueType>, event: React.ChangeEvent<HTMLInputElement>) => {
    if (option.disabled) return;

    const details = detailsFromEvent('item-press', event) as ChangeDetails<'item-press'>;
    onValueChange?.(option.value, details);
    if (!details.canceled && !isControlled) setUncontrolledValue(() => option.value);
  };

  // @todo Add formConfig

  /**
   * Fn: Get Form Classes
   * ---
   */
  const getFormClasses = () => {
    let dirClass;
    let formNoPadding;
    if (direction === 'column') {
      dirClass = 'RadioButtonGroup-force-col';
    }
    if (direction === 'row') {
      dirClass = 'RadioButtonGroup-force-row';
    }

    if (groupLabel) {
      formNoPadding = 'RadioButtonGroup-force-no-padding';
    }

    return classNames(formClassName, dirClass, theme === 'success' ? 'success' : '', formNoPadding);
  };

  /**
   * Fn: Get Title Class
   * ---
   */
  const getTitleClass = () => {
    if (groupLabelNoPadding) {
      return 'RadioButtonGroup-title-no-padding';
    }

    return '';
  };

  const { formConfig } = useFormConfig({
    inputs: {
      group: {},
    },
  });

  /**
   * Return view
   * ---
   */
  return (
    <ComponentContainer
      data-slot="radio-button-group"
      className={classNames('RadioButtonGroup-container')}
      testId={testId}
    >
      <Render if={!!groupLabel}>
        <div className={classNames('RadioButtonGroup-title', getTitleClass())}>
          <Label value={groupLabel} replacements={replacements} fontWeight={groupLabelFontWeight} />
        </div>
      </Render>
      <Form className={getFormClasses()} config={formconfig}>
        {options.map((radio: RadioData<ValueType>, index: number) => (
          <div key={index}>
            <AnimatedConditional condition={!!radio.infoText && width <= breakpoints.mobile}>
              {typeof radio.infoText === 'string' ? (
                <Text
                  translate={true}
                  type={TextTypes.textCaption}
                  replacements={radio.replacements ?? replacements}
                  fontWeight={FontWeights.regular}
                >
                  {radio.infoText}
                </Text>
              ) : (
                radio.infoText
              )}
            </AnimatedConditional>

            <RadioButtonControl
              testId={`radio-button${index}`}
              formConfig={formConfig.group}
              onChangeFn={(event) => handleOptionChange(radio, event)}
              nativeGroupName={nativeName}
              labelText={radio.labelText}
              value={radio.value}
              checked={selectedValue !== undefined && selectedValue === radio.value}
              disabled={radio.disabled}
              labelClassName={radio.labelClassName}
              theme={theme}
              translate={translate}
              replacements={radio.replacements ?? replacements}
              capitalizeOption={capitalizeOptions}
              children={radio.children}
            />
          </div>
        ))}
      </Form>
    </ComponentContainer>
  );
};
