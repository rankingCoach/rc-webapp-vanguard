import { FormFieldType } from '@custom-hooks/useFormConfig';
import {
  InputAdornmentProps,
  InputBaseControl,
  type InputBaseValueChangeHandler,
  InputCounterProps,
  InputEventsProps,
  InputFormConfigProps,
  InputHighlightsProps,
  InputLabelProps,
  InputValueProps,
} from '@vanguard/_internal/InputBase/InputBase';
import type { VanguardTextFieldProps } from '@vanguard/_internal/mui-legacy-props';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import React, { useMemo } from 'react';

export type LegacyInputProps = {
  className?: string;
  inputClassName?: string;
  testId?: string;
  readonly?: boolean;
  type?: 'text' | 'number' | 'email' | 'date' | 'password';
  /** `small`: the compact 32px filled field for toolbars (e.g. a search with a leading icon `adornment`). */
  size?: 'small' | 'medium';
  isLoading?: boolean;
  loadingText?: string;
  textFieldProps?: VanguardTextFieldProps;
} & InputValueProps &
  InputCounterProps &
  InputHighlightsProps &
  InputLabelProps &
  InputEventsProps &
  InputFormConfigProps &
  InputAdornmentProps;

export type InputProps = Omit<LegacyInputProps, 'value' | 'onChange'> & {
  /** Omit to use an uncontrolled input. `null` represents an empty value. */
  value?: InputValueProps['value'] | null;
  /** Reports the text after the native field or custom control has applied the edit. */
  onValueChange?: InputBaseValueChangeHandler;
};

export const Input = ({ value, ...props }: InputProps) => (
  <InputControl
    {...props}
    value={value === null ? '' : value}
    onChange={undefined}
    boundValueSync={value === null && !props.valueAsDefaultValue ? 'skip' : undefined}
  />
);

/** @internal The WordPress adapter uses the same field and the 4.0 event path. */
export const InputControl = (
  props: LegacyInputProps & { onValueChange?: InputBaseValueChangeHandler; boundValueSync?: 'skip' },
) => {
  const { className, inputClassName, type = 'text', testId } = props;

  const fieldType: FormFieldType = useMemo(() => (type === 'number' ? 'InputNumber' : 'Input'), [type]);

  /**
   * Return View
   */
  return (
    <ComponentContainer data-slot="input" className={className}>
      <InputBaseControl
        testId={testId}
        formFieldType={fieldType}
        type={type}
        multiline={false}
        {...props}
        className={inputClassName}
      />
    </ComponentContainer>
  );
};
