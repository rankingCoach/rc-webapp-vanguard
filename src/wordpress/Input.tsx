import React from 'react';
import { InputControl, type LegacyInputProps } from '../core/Input/Input';

export type InputProps = LegacyInputProps;

export const Input = (props: InputProps) => <InputControl {...props} onValueChange={undefined} />;
