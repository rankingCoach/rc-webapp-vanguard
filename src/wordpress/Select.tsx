import type { InputEventsProps } from '../core/_internal/InputBase/InputBase';
import { SelectControl, type SelectOnChange, type SelectProps as CoreSelectProps } from '../core/Select/Select';

export type SelectProps<T extends string = any> = Omit<CoreSelectProps<T>, 'onValueChange' | 'textFieldProps'> &
  Pick<InputEventsProps, 'onChange'> & { onChange?: SelectOnChange };

export const Select = ({ onChange, ...props }: SelectProps) => <SelectControl {...props} onLegacyChange={onChange} />;
