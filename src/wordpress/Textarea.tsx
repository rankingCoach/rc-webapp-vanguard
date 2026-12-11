import React from 'react';
import { type LegacyTextareaProps, TextareaControl } from '../core/Textarea/Textarea';

export type TextareaProps = LegacyTextareaProps;

export const Textarea = (props: TextareaProps) => <TextareaControl {...props} onValueChange={undefined} />;
