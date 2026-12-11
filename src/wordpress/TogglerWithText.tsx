import { TogglerWithTextControl, type TogglerWithTextProps as CoreTogglerWithTextProps } from '../core/TogglerWithText/TogglerWithText';

export interface TogglerWithTextProps extends Omit<CoreTogglerWithTextProps, 'onValueChange'> {
  onChange?: (selection: string) => void;
}

export const TogglerWithText = ({ onChange, ...props }: TogglerWithTextProps) => (
  <TogglerWithTextControl {...props} onLegacyChange={onChange} />
);
