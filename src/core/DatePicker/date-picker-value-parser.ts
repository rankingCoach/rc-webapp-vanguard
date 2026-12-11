import { isForeignMoment } from '@helpers/_internal/legacy-date';
import { formatDate } from '@helpers/format-utils';

export const datePickerValueParser = (value: unknown): string | undefined => {
  switch (typeof value) {
    case 'undefined':
      return undefined;
    case 'object':
      //TODO DATE OBJECT
      // console.log("value", value);
      if (value === null) {
        return undefined;
      }

      // a consumer moment (Vanguard ships no moment of its own)
      if (isForeignMoment(value)) {
        return formatDate(value, false);
      }

      throw new Error('Object detected');
      return undefined;
    case 'boolean':
      return `${value}`;
    case 'number':
      return `${value}`;
    case 'string':
      return value;
    case 'function':
      return undefined;
    case 'symbol':
      return undefined;
    case 'bigint':
      return `${value}`;
  }
};
