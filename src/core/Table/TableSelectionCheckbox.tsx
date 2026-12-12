import { CheckBox, type CheckBoxProps } from '@vanguard/CheckBox/CheckBox';
import { useLayoutEffect, useRef } from 'react';

interface TableSelectionCheckboxProps extends Pick<CheckBoxProps, 'checked' | 'disabled' | 'onCheckedChange'> {
  label: string;
  indeterminate?: boolean;
}

export const TableSelectionCheckbox = ({
  label,
  checked,
  disabled,
  indeterminate = false,
  onCheckedChange,
}: TableSelectionCheckboxProps) => {
  const inputRef = useRef<HTMLInputElement>(null);

  useLayoutEffect(() => {
    const input = inputRef.current;
    if (input) {
      input.setAttribute('aria-label', label);
      input.indeterminate = indeterminate;
    }
  }, [label, indeterminate]);

  return (
    <CheckBox
      checked={checked}
      disabled={disabled}
      intermediate={indeterminate}
      inputRef={inputRef}
      onCheckedChange={(next, details) => {
        onCheckedChange?.(next, details);
        // The browser clears its mixed state on press, even if a controlled host keeps its value.
        if (inputRef.current) inputRef.current.indeterminate = indeterminate;
      }}
    />
  );
};
