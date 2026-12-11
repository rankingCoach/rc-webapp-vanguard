import type { FormConfigElement } from '@custom-hooks/useFormConfig';
import type { NonCancelableChangeDetails, ValueChangeHandler } from '../../primitives/core/change-details';

export type DatePickerValueChangeDetails = NonCancelableChangeDetails<'input-change' | 'item-press' | 'close-press'>;

export interface DatePickerProps {
  value?: number;
  required?: boolean;
  label?: string;
  minDate?: number;
  maxDate?: number;
  disablePast?: boolean;
  formconfig?: FormConfigElement;
  /** F3: bind to the nearest <Form config>'s field of this name (no `formconfig` prop needed). */
  field?: string;
  /** F3: element index for array fields bound with `field`. */
  index?: number;
  closeOnCLickAway?: boolean;
  onValueChange?: ValueChangeHandler<number | null | undefined, DatePickerValueChangeDetails>;
  locale: string;
}

export { DatePickerShell as DatePicker } from './DatePickerShell';
