import moment from 'moment';
import { expect, it } from 'vitest';

import { formatLegacy } from './legacy-date';

it.each([-101, -100, -1, 0, 1, 100, 2026])('matches Moment calendar years for %i', (year) => {
  const local = new Date(2000, 0, 15, 12);
  local.setFullYear(year);
  const utc = new Date(Date.UTC(2000, 0, 15, 12));
  utc.setUTCFullYear(year);

  expect(formatLegacy(local, 'YY')).toBe(moment(local).format('YY'));
  expect(formatLegacy(local, 'YYYY/YY/yyyy')).toBe(moment(local).format('YYYY/YY/yyyy'));
  expect(formatLegacy(utc, 'YYYY/YY/yyyy', true)).toBe(moment.utc(utc).format('YYYY/YY/yyyy'));
});
