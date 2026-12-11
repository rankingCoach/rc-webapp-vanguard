import './TimePicker.scss';

import { FormConfigElement } from '@custom-hooks/useFormConfig';
import { isValidDate, parseWithFormat } from '@helpers/_internal/legacy-date';
import { classNames } from '@helpers/classNames';
import { formatHours, getHourFormat } from '@helpers/format-utils';
import { generateHoursList, HourType } from '@helpers/hours-list';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { Select, SelectOptionProp, SelectOptionProps } from '@vanguard/Select/Select';
import React, { useEffect, useState } from 'react';
import {
  detailsFromEvent,
  type NonCancelableChangeDetails,
  type ValueChangeHandler,
  withoutCancel,
} from '../../primitives/core/change-details';
import { useFieldBinding } from '../../primitives/react/form/use-field-binding';
import { useResolvedFormConfig } from '../Form/use-resolved-form-config';
import { Icon } from '../Icon/Icon';
import { IconNames } from '../Icon/IconNames';

/** 5.0: why the time changed (an option was picked) and which option. */
/**
 * 5.0: why the time changed and which option. `item-press` carries the option click's event; `imperative` is a form-driven
 * update (no event). Not cancelable: Select and the form binding commit the pick before TimePicker reports it.
 */
export type TimePickerChangeDetails = NonCancelableChangeDetails<'item-press' | 'imperative'> & {
  option?: SelectOptionProp;
};

export type TimePickerProps = {
  id?: string;
  value?: string;
  label: string;
  showAmPm?: boolean;
  hourListType: HourType;
  min?: string;
  max?: string;
  containerClassName?: string;
  /** 5.0 (replaces `onChange`): the picked time and `details.option`. */
  onValueChange?: ValueChangeHandler<string, TimePickerChangeDetails>;
  testId?: string;
  formconfig?: FormConfigElement;
  /** F3: bind to the nearest <Form config>'s field of this name (no `formconfig` prop needed). */
  field?: string;
  /** F3: element index for array fields bound with `field`. */
  index?: number;
  freeSolo?: boolean;
};

/** An option is disabled when it lies before `min` or after `max` (both parsed in the option's hour format). */
export const isTimeOptionDisabled = (hour: string, min?: string, max?: string, showAmPm = false): boolean => {
  if (!(min || max)) return false;
  const hrFormat = getHourFormat(showAmPm);
  // as moment(x, format): undefined parses as the text 'undefined'; comparisons with an invalid side are false
  const hourDate = parseWithFormat(hour, hrFormat);
  const minDate = parseWithFormat(String(min), hrFormat);
  const maxDate = parseWithFormat(String(max), hrFormat);
  const comparable = (d: Date) => isValidDate(hourDate) && isValidDate(d);
  return (
    (comparable(minDate) && minDate.getTime() > hourDate.getTime()) ||
    (comparable(maxDate) && maxDate.getTime() < hourDate.getTime())
  );
};

export const TimePicker = (props: TimePickerProps) => {
  const {
    onValueChange,
    label,
    value,
    hourListType,
    containerClassName,
    min,
    max,
    showAmPm,
    id,
    testId,
    formconfig: formconfigProp,
    field,
    index: fieldIndex,
    freeSolo,
  } = props;
  // F3: explicit formconfig (legacy) or `field` resolved from the nearest Form's context.
  const formconfig = useResolvedFormConfig(formconfigProp, field, fieldIndex);
  // Item 2: form state is read through the binding seam only.
  const binding = useFieldBinding(formconfig);

  const [valueFormatted, setValueFormatted] = useState(formatHours(value ?? binding.currentValue ?? '', showAmPm));
  useEffect(() => {
    if (value) {
      setValueFormatted(formatHours(value, showAmPm));
    }
  }, [value, showAmPm]);

  const [options, setOptions] = useState<SelectOptionProps>([]);
  useEffect(() => {
    const hourList = generateHoursList(hourListType, showAmPm);
    const mappedOptions = hourList.map((hour, key) => {
      const disabled = isTimeOptionDisabled(hour, min, max, showAmPm);
      return { key: key, value: hour, title: hour, disabled: disabled };
    });
    setOptions(mappedOptions);
  }, [min, max, showAmPm]);

  /**
   * Return View
   */
  return (
    <ComponentContainer
      className={classNames('TimePicker-container', containerClassName)}
      testId={testId}
      data-slot="time-picker"
    >
      <Icon className={'TimePicker-icon'} color={'--n500'}>
        {IconNames.clock}
      </Icon>
      <Select
        formconfig={formconfig}
        id={id}
        label={label}
        value={valueFormatted}
        valueAsDefaultValue={false}
        onChange={
          onValueChange &&
          ((e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>, option?: SelectOptionProp) =>
            onValueChange(e.target.value, {
              // a real option click hands a (cloned) Event; InputBase's form sync hands a plain { target } object
              ...withoutCancel(e instanceof Event ? detailsFromEvent('item-press', e) : detailsFromEvent('imperative')),
              option,
            } as TimePickerChangeDetails))
        }
        options={options}
        freeSolo={freeSolo}
        required={true}
        translateOptions={false}
      />
    </ComponentContainer>
  );
};
