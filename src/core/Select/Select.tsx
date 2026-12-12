import styles from './Select.module.scss';
import { dFlex, gap1 } from '@globalStyles';
import { classNames } from '@helpers/classNames';
import { translationService } from '@services/translation.service';
import {
  InputBaseControl,
  InputEventsProps,
  InputFormConfigProps,
  InputLabelProps,
  InputPopoverProps,
  InputSelectProps,
  InputSizeProps,
  InputValueProps,
  type rcInputBaseProps,
} from '@vanguard/_internal/InputBase/InputBase';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { Render } from '@vanguard/Render/Render';
import { Text, TextTypes } from '@vanguard/Text/Text';
import React, { ChangeEvent, useEffect, useRef, useState } from 'react';
import {
  type ChangeDetails,
  detailsFromEvent,
  type NonCancelableChangeDetails,
  withoutCancel,
} from '../../primitives/core/change-details';
import { MenuOption } from '../../primitives/react/Menu/MenuOption';
import type { SelectValueChangeRequest } from '../../primitives/react/TextField/SelectTextField';

export type SelectOptionsComponentProps = Omit<SelectOptionProp, 'component'> & {
  selectedItem: SelectOptionProp | null;
};
export type SelectOptionProp<T extends string = any> = {
  key: string | number;
  value: T | number;
  title: string | number;
  description?: string;
  disabled?: boolean;
  hidden?: boolean;
  className?: string;
  leftImageUrl?: string;
};

export type SelectOptionProps<T extends string = any> = SelectOptionProp[];
export type SelectOnChange = (
  e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  selectedValue?: SelectOptionProp,
) => void;

type SelectChangeReason = Parameters<SelectValueChangeRequest>[2];

export type SelectValueChangeDetails<T extends string = any> = (
  | ChangeDetails<SelectChangeReason>
  | NonCancelableChangeDetails<'imperative'>
) & { option: SelectOptionProp<T> };

export type SelectProps<T extends string = any> = {
  testId?: string;
  className?: string;
  options?: SelectOptionProps<T>;
  adornment?: React.ReactNode[];
  customOptionsRenderer?: React.ComponentType<SelectOptionsComponentProps>;
  customInputRenderer?: React.ComponentType<SelectOptionsComponentProps>;
  ellipsis?: boolean;
  containToSelectWidth?: boolean;
  descriptionUnderTitle?: boolean;
  translateOptions?: boolean;
  valueAsDefaultValue?: boolean;
  freeSolo?: boolean; // New prop to enable freeSolo functionality
} & InputPopoverProps &
  Pick<rcInputBaseProps, 'textFieldProps'> &
  InputValueProps &
  InputLabelProps &
  Omit<InputEventsProps, 'onChange'> &
  InputFormConfigProps &
  InputSelectProps &
  InputSizeProps & {
    onValueChange?: (value: T | number, details: SelectValueChangeDetails<T>) => void;
  };

type SelectControlProps = SelectProps & {
  onLegacyChange?: SelectOnChange;
  boundValueSync?: 'include-zero';
  controlledValue?: boolean;
};
export const SelectControl = ({ onValueChange, onLegacyChange, controlledValue, ...props }: SelectControlProps) => {
  const {
    className,
    options,
    customOptionsRenderer,
    value = '',
    adornment,
    testId,
    translateOptions = true,
    valueAsDefaultValue = true,
    descriptionUnderTitle = false,
    ellipsis = false,
    containToSelectWidth = false,
    freeSolo = false,
    customInputRenderer,
  } = props;

  const [localValue, setLocalValue] = useState(value);
  const innerValue = controlledValue ? value : localValue;
  const [selectedItemValue, setSelectedItemValue] = useState<SelectOptionProp | null>(null);
  const [selectWidth, setSelectWidth] = useState<number>(0);
  const [adornmentIndex, setAdornmentIndex] = useState(0);
  const selectInputRef = useRef<HTMLDivElement>(null);

  const showAdornment = (index: number): React.ReactNode | null => {
    if (!adornment) return null;
    return adornment[index];
  };

  useEffect(() => {
    if (selectInputRef.current) {
      const width = selectInputRef.current.clientWidth;
      setSelectWidth(width);
    }
  }, [selectInputRef]);

  useEffect(() => {
    if (!controlledValue) setLocalValue(value);
  }, [controlledValue, value]);

  useEffect(() => {
    const selectedItem = options?.find((option) => option.value === innerValue);
    setAdornmentIndex(Number(selectedItem?.key));
    setSelectedItemValue(selectedItem || null);
  }, [innerValue, options]);

  const allowsSelectValueChange: SelectValueChangeRequest = (value, event, reason) => {
    const option = options?.find((item) => item.value === value);
    if (!option || !onValueChange) return true;
    const details = Object.assign(detailsFromEvent(reason, event), { option }) as ChangeDetails<SelectChangeReason> & {
      option: SelectOptionProp;
    };
    onValueChange(option.value, details);
    return !details.canceled;
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const inputValue = e.target.value;
    if (!controlledValue) setLocalValue(inputValue);

    const selectedItem = options?.find((option) => option.value === inputValue);
    if (selectedItem) {
      onLegacyChange?.(e, selectedItem);
      // A form echo uses InputBase's event-shaped value without a native interaction.
      if (e.type === undefined) {
        const details = withoutCancel(detailsFromEvent('imperative') as ChangeDetails<'imperative'>);
        onValueChange?.(selectedItem.value, { ...details, option: selectedItem });
      }
      if (!controlledValue) {
        setAdornmentIndex(Number(selectedItem.key));
        setSelectedItemValue(selectedItem);
      }
    }
  };

  return (
    <ComponentContainer
      className={classNames(className)}
      testId={testId}
      innerRef={selectInputRef}
      data-slot="select"
      data-disabled={props.disabled ? '' : undefined}
    >
      <InputBaseControl
        {...props}
        onBeforeSelectValueChange={onValueChange ? allowsSelectValueChange : undefined}
        formFieldType={'Select'}
        value={innerValue}
        valueAsDefaultValue={valueAsDefaultValue}
        select={true}
        multiline={false}
        adornment={showAdornment(adornmentIndex)}
        triggerChangeOnStateFieldChange={true}
        selectRenderValue={(value: string | number) => {
          if (!options) {
            return '';
          }

          const item = options.find((option) => option.value === value);

          if (customInputRenderer && typeof customInputRenderer === 'function') {
            const renderItem: SelectOptionProp = item ?? {
              className: '',
              description: '',
              disabled: false,
              key: '',
              leftImageUrl: '',
              title: '',
              value: '',
            };
            return React.createElement(customInputRenderer, {
              ...renderItem,
              selectedItem: selectedItemValue ?? null,
            });
          }

          if (!item && !freeSolo) {
            if (item) {
              console.warn('Select: value not found in options', item, options);
            }
            return null;
          }

          if (translateOptions && item) {
            return translationService.get(`${item.title}`).value;
          }
          return item ? item.title : value; // Return value directly if freeSolo is enabled
        }}
        onChange={handleInputChange}
      >
        {options &&
          options.map((item, index) => (
            <MenuOption
              key={item.key ?? index}
              value={item.value}
              disabled={item.disabled}
              className={classNames(dFlex, gap1)}
              style={containToSelectWidth ? { maxWidth: selectWidth } : undefined}
            >
              <Render if={!customOptionsRenderer}>
                {showAdornment(index)}
                {item.leftImageUrl && <img src={item.leftImageUrl} alt="" width="32" height="24" />}
                <div className={classNames(descriptionUnderTitle ? styles.descUnderTitle : '', dFlex, gap1)}>
                  <Text type={TextTypes.text} translate={translateOptions}>
                    {item.title}
                  </Text>
                  {item.description && (
                    <Text type={TextTypes.textHelp} translate={translateOptions} ellipsis={ellipsis}>
                      {item.description}
                    </Text>
                  )}
                </div>
              </Render>
              <Render if={!!customOptionsRenderer}>
                {typeof customOptionsRenderer === 'function' &&
                  React.createElement(customOptionsRenderer, {
                    ...item,
                    selectedItem: selectedItemValue ?? null,
                  })}
              </Render>
            </MenuOption>
          ))}
      </InputBaseControl>
    </ComponentContainer>
  );
};

export const Select = (props: SelectProps) => <SelectControl {...props} boundValueSync="include-zero" />;
