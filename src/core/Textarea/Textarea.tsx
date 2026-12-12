import React from 'react';

import { useComponentDefaults, useVanguardPresetSwitch } from '../../vanguard-config/vanguard-config-context';
import {
  InputAdornmentProps,
  InputBaseControl,
  type InputBaseValueChangeHandler,
  InputCounterProps,
  InputEventsProps,
  InputFormConfigProps,
  InputHelperLinkProps,
  InputHighlightsProps,
  InputLabelProps,
  InputTextareaProps,
  InputValueProps,
  PopoverHighlightType,
} from '../_internal/InputBase/InputBase';
import { ComponentContainer } from '../ComponentContainer/ComponentContainer';

export type LegacyTextareaProps = {
  value?: string;
  className?: string;
  testId?: string;
  /** Prevents editing while keeping the textarea focusable and submittable. */
  readonly?: boolean;
  popoverHighlight?: PopoverHighlightType;
} & Omit<InputValueProps, 'value'> &
  Omit<InputTextareaProps, 'multiline'> &
  InputLabelProps &
  InputCounterProps &
  InputHighlightsProps &
  InputEventsProps &
  InputFormConfigProps &
  InputAdornmentProps &
  InputHelperLinkProps;

export type TextareaProps = Omit<LegacyTextareaProps, 'value' | 'onChange'> & {
  /** Omit to use an uncontrolled textarea. `null` represents an empty value. */
  value?: string | null;
  /** Reports the text after the field has applied the edit. */
  onValueChange?: InputBaseValueChangeHandler;
};

export const Textarea = ({ value, rows, minRows, ...props }: TextareaProps) => {
  // Keep the existing server fallback and honor either instance size prop.
  const preset = useVanguardPresetSwitch(undefined, rows === undefined && minRows === undefined);
  const { minRows: configuredMinRows } = useComponentDefaults('Textarea', { minRows });

  return (
    <TextareaControl
      {...props}
      rows={rows}
      minRows={preset ? configuredMinRows : minRows}
      value={value === null ? '' : value}
      onChange={undefined}
      boundValueSync={value === null && !props.valueAsDefaultValue ? 'skip' : undefined}
    />
  );
};

/** @internal The WordPress adapter uses the same field and the 4.0 event path. */
export const TextareaControl = (
  props: LegacyTextareaProps & { onValueChange?: InputBaseValueChangeHandler; boundValueSync?: 'skip' },
) => {
  const {
    className,
    counter = true,
    allowBreakLines = false,
    highlightUrl = true,
    highlightWords,
    highlightLengthExceeded = true,
    minRows,
    maxRows,
    popoverHighlight,
    testId,
    labelType = 'static',
  } = props;

  /**
   * Return view
   */
  return (
    <ComponentContainer data-slot="textarea" style={{ width: '100%' }} className={className}>
      <InputBaseControl
        testId={testId}
        formFieldType={'Textarea'}
        counter={counter}
        multiline={true}
        popoverHighlight={popoverHighlight}
        allowBreakLines={allowBreakLines}
        highlightUrl={highlightUrl}
        highlightWords={highlightWords}
        highlightLengthExceeded={highlightLengthExceeded}
        labelType={labelType}
        minRows={minRows}
        maxRows={maxRows}
        {...props}
      />
    </ComponentContainer>
  );
};

export function getRowsBasedOnContent(content: string, minRows: number, maxRows: number) {}
