import {
  abbreviateNumber,
  abbreviateNumberInLocale,
  formatChangeInLocale,
  formatNumberInLocale,
} from '@helpers/round-number';
import { describe, expect, test } from 'vitest';

describe('abbreviateNumberInLocale', () => {
  test('German writes thousands in full with its grouping', () => {
    expect(abbreviateNumberInLocale(400, 'de-DE')).toBe('400');
    expect(abbreviateNumberInLocale(1284, 'de-DE')).toBe('1.284');
    expect(abbreviateNumberInLocale(112123, 'de-DE')).toBe('112.123');
  });

  test('German abbreviates millions in its own words', () => {
    expect(abbreviateNumberInLocale(1500000, 'de-DE')).toBe('1,5 Mio.');
  });

  test('English keeps its short form', () => {
    expect(abbreviateNumberInLocale(1284, 'en-GB')).toBe('1.3K');
    expect(abbreviateNumberInLocale(11000, 'en-US')).toBe('11K');
  });

  test('an unknown locale tag falls back to German', () => {
    expect(abbreviateNumberInLocale(1284, 'not a locale')).toBe('1.284');
  });
});

describe('formatNumberInLocale', () => {
  test('the decimal sign and grouping of the locale', () => {
    expect(formatNumberInLocale(8.64, 'de-DE')).toBe('8,6');
    expect(formatNumberInLocale(4820, 'de-DE')).toBe('4.820');
    expect(formatNumberInLocale(4820, 'en-US')).toBe('4,820');
  });

  test('a star average keeps one decimal with a minimum of one fraction digit', () => {
    expect(formatNumberInLocale(4.84, 'de-DE', 1, 1)).toBe('4,8');
    expect(formatNumberInLocale(4, 'ro-RO', 1, 1)).toBe('4,0');
    expect(formatNumberInLocale(4, 'en-US', 1, 1)).toBe('4.0');
    expect(formatNumberInLocale(4, 'de-DE')).toBe('4');
  });
});

describe('formatChangeInLocale', () => {
  test('a whole percentage with its sign in the locale', () => {
    expect(formatChangeInLocale(2104, 1846, 'de-DE')).toBe('+14 %');
    expect(formatChangeInLocale(97, 100, 'de-DE')).toBe('-3 %');
    expect(formatChangeInLocale(46, 38, 'en-US')).toBe('+21%');
  });

  test('no change without a previous value to compare with', () => {
    expect(formatChangeInLocale(40, undefined, 'de-DE')).toBeUndefined();
    expect(formatChangeInLocale(40, 0, 'de-DE')).toBeUndefined();
  });
});

describe('abbreviateNumber (unchanged, the switch-off format)', () => {
  test('keeps the English short form for every caller', () => {
    expect(abbreviateNumber(400)).toBe('400');
    expect(abbreviateNumber(1123)).toBe('1.1K');
    expect(abbreviateNumber(112123)).toBe('112.1K');
  });
});
