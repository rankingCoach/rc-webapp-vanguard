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
    inputRef.current?.setAttribute('aria-label', label);
  }, [label]);

  return (
    <CheckBox
      checked={indeterminate || checked}
      disabled={disabled}
      intermediate={indeterminate}
      inputRef={inputRef}
      onCheckedChange={(next, details) => {
        // A mixed page selects the remaining rows on press, even though its checkbox draws the checked state.
        onCheckedChange?.(indeterminate || next, details);
      }}
    />
  );
};
