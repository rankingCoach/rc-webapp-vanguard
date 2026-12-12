import { formatLegacy, isDateObject, isForeignMoment, MomentLike, parseLegacy } from '@helpers/_internal/legacy-date';
import { formatDateForComparison } from '@vanguard/DateRangePicker/date-range-picker-utils/date-range-picker-utils';
import { isAfter } from 'date-fns';

/** `moment(input).format(pattern)`: a consumer's own Moment formats itself (its locale and UTC/offset mode). */
const formatInput = (input: unknown, pattern: string): string =>
  isForeignMoment(input) ? input.format(pattern) : formatLegacy(parseLegacy(input), pattern);

export const addDays = function (date: Date, days: number = 0) {
  date.setDate(date.getDate() + days);
  return date;
};

export const datesAreDifferent = (d1?: Date | MomentLike, d2?: Date | MomentLike): boolean => {
  if ((!d1 && !!d2) || (!!d2 && !d1)) {
    return false;
  }
  if (!d1 && !d2) {
    return false;
  }

  return formatDateForComparison(d1) !== formatDateForComparison(d2);
};

export const dateIsBefore = (
  d1: Date | MomentLike | string | undefined,
  d2: Date | MomentLike | string | undefined,
): boolean => {
  if (!d1 && !!d2) {
    return true;
  }
  if (!!d1 && !d2) {
    return false;
  }
  // moment(d2).isAfter(d1): false when either side is invalid
  return isAfter(parseLegacy(d2), parseLegacy(d1));
};

export const dateIsSameDay = (
  d1: Date | MomentLike | string | undefined,
  d2: Date | MomentLike | string | undefined,
): boolean => {
  return formatInput(d1, 'YYYY-MM-DD') === formatInput(d2, 'YYYY-MM-DD');
};

export const formatForStore = (date: Date | MomentLike): string => {
  return formatInput(date, 'YYYY-MM-DDTHH:mm:ss');
};

export const isValidDate = (date: Date | string): boolean => {
  if (typeof date === 'string') {
    const parsedDate = new Date(date);
    return !isNaN(parsedDate.getTime());
  }
  return isDateObject(date) && !isNaN(date.getTime());
};
