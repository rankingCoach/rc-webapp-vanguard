import React from 'react';
import { warnIgnoredMuiProps } from '../_internal/warn-ignored-mui-props';
import { OwnProgressBar } from './own-progress-bar';

export interface ProgressBarProps {
  progressValue?: number;
  height?: string;
  className?: string;
  width?: string;
  color?: string;
  bgColor?: string;
  isBlurred?: boolean;
  variant?: 'determinate' | 'indeterminate' | 'buffer' | 'query';
}

/**
 * Every variant renders on the own core. MUI out (2026-11-29): MUI LinearProgress's `buffer` and `query` variants
 * (0 real uses) stay in the type, render the closest own variant (buffer → determinate, query → indeterminate) and
 * warn once in development.
 */
export const ProgressBar = (props: ProgressBarProps) => {
  const { variant = 'determinate' } = props;
  if (variant === 'determinate' || variant === 'indeterminate') return <OwnProgressBar {...props} variant={variant} />;
  warnIgnoredMuiProps('ProgressBar', [`variant="${variant}"`]);
  return <OwnProgressBar {...props} variant={variant === 'buffer' ? 'determinate' : 'indeterminate'} />;
};
