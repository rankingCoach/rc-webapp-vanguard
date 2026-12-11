import { formatLegacy, parseLegacy, parseWithFormat } from '@helpers/_internal/legacy-date';
import { translationService } from '@services/translation.service';
import { isValid } from 'date-fns';

export type DateRangePickerFormatterDayMonth = { day: number; month: number };
export type DateRangePickerFormatterDayReturn = {
  startDate: DateRangePickerFormatterDayMonth | null;
  endDate: DateRangePickerFormatterDayMonth | null;
};

export class DateRangePickerFormatter {
  separator: '-' = '-';
  dayFormat: string = 'DD';
  monthFormat: string = 'MMM';

  formatDate = (val?: string | Date) => {
    return `${formatLegacy(parseLegacy(val), this.dayFormat)} ${translationService.get(formatLegacy(parseLegacy(val), this.monthFormat)).value}`;
  };
  dayPlaceholder: '_' = '_';
  monthPlaceholder: '_' = '_';

  /**
   * Receives 2 dates and returns a string to display in input
   * */
  formatDateRangePickerInput(startDate?: Date, endDate?: Date) {
    return `${this.formatDate(startDate)}${this.separator}${this.formatDate(endDate)}`;
  }

  formatStringToDates(e: string): DateRangePickerFormatterDayReturn {
    const split = e.split(this.separator);
    const startDateString = split[0];
    const endDateString = split[1];
    const toTest = [startDateString, endDateString];
    const conditions = [this.monthPlaceholder, this.dayPlaceholder];
    let containsPlaceholders = false;
    /**
     * Check if a string date contains any of the placeholders
     * If it does it is not a complete date so we do not parse it
     * */
    for (const str of toTest) {
      if (conditions.some((el) => str.includes(el))) {
        containsPlaceholders = true;
        break;
      }
    }

    const toRet: DateRangePickerFormatterDayReturn = {
      startDate: null,
      endDate: null,
    };

    if (containsPlaceholders) {
      return toRet;
    }

    // get the translation key for the startDateString and endDateString
    const startDateStringKey = `${startDateString.trim().split(' ')[0]} ${
      translationService.getTranslationKey(startDateString.trim().split(' ')[1]).key
    }`;
    const startDate = parseWithFormat(startDateStringKey, `${this.dayFormat} ${this.monthFormat}`);

    const endDateStringKey = `${endDateString.trim().split(' ')[0]} ${
      translationService.getTranslationKey(endDateString.trim().split(' ')[1]).key
    }`;
    const endDate = parseWithFormat(endDateStringKey, `${this.dayFormat} ${this.monthFormat}`);

    if (isValid(startDate)) {
      toRet.startDate = {
        day: parseInt(formatLegacy(startDate, 'D')),
        month: parseInt(formatLegacy(startDate, 'MM')),
      };
    }

    if (isValid(endDate)) {
      toRet.endDate = {
        day: parseInt(formatLegacy(endDate, 'D')),
        month: parseInt(formatLegacy(endDate, 'MM')),
      };
    }

    return toRet;
  }
}

export const dateRangePickerFormatter = new DateRangePickerFormatter();
