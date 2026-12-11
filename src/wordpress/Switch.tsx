import React, { type ChangeEventHandler } from 'react';
import { type LoadingBoolean, SwitchControl, type SwitchProps as CoreSwitchProps } from '../core/Switch/Switch';

export interface SwitchProps extends Omit<CoreSwitchProps, 'checked' | 'defaultChecked' | 'onCheckedChange'> {
  /** Accepts a loading boolean, which is treated as false. */
  value: LoadingBoolean | null;
  onChange?: ChangeEventHandler<HTMLInputElement>;
}

export const Switch = ({ value, onChange, ...props }: SwitchProps) => (
  <SwitchControl
    {...props}
    checked={value === true}
    onInputChange={onChange}
    onInputClick={props.readOnly ? (event) => event.preventDefault() : undefined}
  />
);
