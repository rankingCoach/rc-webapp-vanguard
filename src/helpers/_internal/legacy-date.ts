/**
 * Moment-compatible parsing and formatting on plain `Date` + date-fns, so Vanguard can drop moment without changing a
 * single output string (owner, 2026-12-04: "should go with date-fns only").
 *
 * Reproduces moment 2.30.1 with its default `en` locale, exactly as Vanguard's bundled copy ran it, for the patterns
 * Vanguard uses and nothing more (watchdog group 4 ruling). Pinned by `_legacy-date.differential.spec.ts` against
 * moment itself; `_legacy-date.patterns.guard.spec.ts` proves every pattern reaching this file from src is supported.
 *
 * 1. `formatLegacy`: local display through date-fns `format` (tokens translated), UTC display from UTC fields.
 * 2. `parseLegacy` = `moment(input)`: undefined → now, null → invalid, Date, number, Moment-like, ISO 8601 (incl. week
 *    and ordinal dates), RFC 2822, `/Date(n)/`, the `new Date(string)` fallback. Every string shape is kept: user-typed
 *    text reaches it.
 * 3. `parseWithFormat` = `moment(string, format)` / `moment.utc(string, format)`, non-strict, for the call-site tokens
 *    plus the tokens of the ISO formats `parseLegacy` uses internally.
 */
import { format as formatFns, type Locale } from 'date-fns';

/** Anything moment-like a consumer may hand in (rc-webapp passes its own moment instances). */
export type MomentLike = { toDate(): Date };

type ForeignMoment = MomentLike & { format(pattern?: string): string; isValid(): boolean; valueOf(): number };

export const isForeignMoment = (value: unknown): value is ForeignMoment =>
  value != null &&
  typeof value === 'object' &&
  (value as { _isAMomentObject?: unknown })._isAMomentObject != null &&
  typeof (value as ForeignMoment).format === 'function';

const isMomentLike = (value: unknown): value is MomentLike =>
  value != null && typeof value === 'object' && typeof (value as MomentLike).toDate === 'function';

/** Recognizes native dates even when the host swaps Date or supplies one from another realm. */
export const isDateObject = (value: unknown): value is Date => {
  if (value instanceof Date) return true;
  try {
    Date.prototype.getTime.call(value);
    return true;
  } catch {
    return false;
  }
};

export const INVALID_DATE_STRING = 'Invalid date';
export const isValidDate = (d: Date): boolean => !Number.isNaN(d.getTime());
const invalid = (): Date => new Date(Number.NaN);

// ---------------------------------------------------------------------------------------------------------------------
// en locale data (moment 2.30.1 defaults)
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const MONTHS_SHORT = MONTHS.map((m) => m.slice(0, 3));
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WEEKDAYS_SHORT = WEEKDAYS.map((d) => d.slice(0, 3));
/** `moment.monthsShort()` (en): a fresh array, Jan…Dec. */
export const monthsShortEn = (): string[] => [...MONTHS_SHORT];
/** `moment.weekdaysShort(true)` (en, dow 0): a fresh array, Sun…Sat. */
export const weekdaysShortEn = (): string[] => [...WEEKDAYS_SHORT];

const zeroFill = (n: number, targetLength: number): string =>
  (n < 0 ? '-' : '') + `${Math.abs(n)}`.padStart(targetLength, '0');

// ---------------------------------------------------------------------------------------------------------------------
// calendar math (moment's own formulas, used by parsing)
const isLeapYear = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const daysInYear = (y: number) => (isLeapYear(y) ? 366 : 365);
const daysInMonth = (y: number, m: number): number => {
  if (Number.isNaN(y) || Number.isNaN(m)) return Number.NaN;
  const modMonth = ((m % 12) + 12) % 12;
  const year = y + (m - modMonth) / 12;
  return modMonth === 1 ? (isLeapYear(year) ? 29 : 28) : 31 - ((modMonth % 7) % 2);
};

const createDate = (y: number, m: number, d: number, h: number, mi: number, s: number, ms: number): Date => {
  if (y < 100 && y >= 0) {
    const date = new Date(y + 400, m, d, h, mi, s, ms);
    if (Number.isFinite(date.getFullYear())) date.setFullYear(y);
    return date;
  }
  return new Date(y, m, d, h, mi, s, ms);
};

const createUTCDate = (y: number, m = 0, d = 1, h = 0, mi = 0, s = 0, ms = 0): Date => {
  if (y < 100 && y >= 0) {
    const date = new Date(Date.UTC(y + 400, m, d, h, mi, s, ms));
    if (Number.isFinite(date.getUTCFullYear())) date.setUTCFullYear(y);
    return date;
  }
  return new Date(Date.UTC(y, m, d, h, mi, s, ms));
};

/** ISO week rule (dow 1, doy 4), for the ISO week dates `parseLegacy` accepts. */
const firstWeekOffset = (year: number): number => {
  const fwd = 7 + 1 - 4;
  const fwdlw = (7 + createUTCDate(year, 0, fwd).getUTCDay() - 1) % 7;
  return -fwdlw + fwd - 1;
};

const weeksInYear = (year: number): number =>
  (daysInYear(year) - firstWeekOffset(year) + firstWeekOffset(year + 1)) / 7;

const dayOfYearFromWeeks = (year: number, week: number, weekday: number) => {
  const localWeekday = (7 + weekday - 1) % 7;
  const dayOfYear = 1 + 7 * (week - 1) + localWeekday + firstWeekOffset(year);
  if (dayOfYear <= 0) {
    const resYear = year - 1;
    return { year: resYear, dayOfYear: daysInYear(resYear) + dayOfYear };
  }
  if (dayOfYear > daysInYear(year)) return { year: year + 1, dayOfYear: dayOfYear - daysInYear(year) };
  return { year, dayOfYear };
};

// ---------------------------------------------------------------------------------------------------------------------
// formatting

/** The moment tokens Vanguard formats with (guarded), and their date-fns equivalents for local display. */
const DATE_FNS_TOKENS = {
  YYYY: 'uuuu',
  YY: 'yy',
  yyyy: 'yyyy', // moment's year of era
  MM: 'MM',
  MMM: 'MMM',
  MMMM: 'MMMM',
  DD: 'dd',
  D: 'd',
  ddd: 'EEE',
  dddd: 'EEEE',
  HH: 'HH',
  H: 'H',
  hh: 'hh',
  h: 'h',
  mm: 'mm',
  m: 'm',
  ss: 'ss',
  A: 'a', // AM / PM
  a: 'aaa', // am / pm
  Z: 'xxx', // +01:00
} as const;
type FormatToken = keyof typeof DATE_FNS_TOKENS;
export const SUPPORTED_FORMAT_TOKENS: readonly string[] = Object.keys(DATE_FNS_TOKENS);
/** Letters moment prints as themselves. */
const LITERAL_LETTERS = ['T'];

const isFormatToken = (part: string): part is FormatToken => part in DATE_FNS_TOKENS;

/** A pattern as tokens (runs of one letter) and literals; anything else is not a pattern Vanguard uses. */
const splitPattern = (pattern: string): string[] =>
  (pattern.match(/([A-Za-z])\1*|[^A-Za-z]+/g) ?? []).map((part) => {
    if (/^[A-Za-z]/.test(part) && !isFormatToken(part) && !LITERAL_LETTERS.includes(part))
      throw new Error(`legacy-date: unsupported format token '${part}' in '${pattern}'`);
    return part;
  });

const fnsPatterns = new Map<string, string>();
/** The date-fns pattern for a moment pattern (literals quoted). */
const toDateFnsPattern = (pattern: string): string => {
  const known = fnsPatterns.get(pattern);
  if (known !== undefined) return known;
  let out = '';
  for (const part of splitPattern(pattern)) {
    const next = isFormatToken(part) ? DATE_FNS_TOKENS[part] : `'${part.replace(/'/g, "''")}'`;
    // date-fns would read two adjacent translations of one letter (moment `aA`) as a single token
    if (out && out[out.length - 1] === next[0]) throw new Error(`legacy-date: ambiguous format '${pattern}'`);
    out += next;
  }
  fnsPatterns.set(pattern, out);
  return out;
};

const hours12 = (h: number) => h % 12 || 12;
const UTC_FORMATTERS: Record<FormatToken, (d: Date) => string> = {
  YYYY: (d) => zeroFill(d.getUTCFullYear(), 4),
  YY: (d) => zeroFill(d.getUTCFullYear() % 100, 2),
  yyyy: (d) => {
    const year = d.getUTCFullYear();
    return zeroFill(year > 0 ? year : 1 - year, 4);
  },
  MM: (d) => zeroFill(d.getUTCMonth() + 1, 2),
  MMM: (d) => MONTHS_SHORT[d.getUTCMonth()],
  MMMM: (d) => MONTHS[d.getUTCMonth()],
  DD: (d) => zeroFill(d.getUTCDate(), 2),
  D: (d) => `${d.getUTCDate()}`,
  ddd: (d) => WEEKDAYS_SHORT[d.getUTCDay()],
  dddd: (d) => WEEKDAYS[d.getUTCDay()],
  HH: (d) => zeroFill(d.getUTCHours(), 2),
  H: (d) => `${d.getUTCHours()}`,
  hh: (d) => zeroFill(hours12(d.getUTCHours()), 2),
  h: (d) => `${hours12(d.getUTCHours())}`,
  mm: (d) => zeroFill(d.getUTCMinutes(), 2),
  m: (d) => `${d.getUTCMinutes()}`,
  ss: (d) => zeroFill(d.getUTCSeconds(), 2),
  A: (d) => (d.getUTCHours() > 11 ? 'PM' : 'AM'),
  a: (d) => (d.getUTCHours() > 11 ? 'pm' : 'am'),
  Z: () => '+00:00',
};
const formatUtc = (date: Date, pattern: string): string =>
  splitPattern(pattern)
    .map((part) => (isFormatToken(part) ? UTC_FORMATTERS[part](date) : part))
    .join('');

/**
 * `moment(date).format(pattern)` (local) or `moment.utc(date).format(pattern)` (utc), default pattern as moment.
 * `locale` (local display only) is for the DatePicker tests; shipped code passes none, which is moment's `en`.
 */
export const formatLegacy = (date: Date, pattern?: string, utc = false, locale?: Locale): string => {
  if (!isValidDate(date)) return INVALID_DATE_STRING;
  if (utc) return pattern ? formatUtc(date, pattern) : `${formatUtc(date, 'YYYY-MM-DDTHH:mm:ss')}Z`;
  const options = locale ? { locale } : undefined;
  const year = date.getFullYear();
  if (year > 0 || !pattern) return formatFns(date, toDateFnsPattern(pattern || 'YYYY-MM-DDTHH:mm:ssZ'), options);

  // Moment's YY uses a signed remainder, while date-fns yy uses the year of era.
  return pattern
    .split(/(?<!Y)YY(?!Y)/)
    .map((part) => (part ? formatFns(date, toDateFnsPattern(part), options) : ''))
    .join(zeroFill(year % 100, 2));
};

// ---------------------------------------------------------------------------------------------------------------------
// parsing: moment(input)
const ASP_NET_JSON = /^\/?Date\((-?\d+)/i;
const EXTENDED_ISO =
  /^\s*((?:[+-]\d{6}|\d{4})-(?:\d\d-\d\d|W\d\d-\d|W\d\d|\d\d\d|\d\d))(?:(T| )(\d\d(?::\d\d(?::\d\d(?:[.,]\d+)?)?)?)([+-]\d\d(?::?\d\d)?|\s*Z)?)?$/;
const BASIC_ISO =
  /^\s*((?:[+-]\d{6}|\d{4})(?:\d\d\d\d|W\d\d\d|W\d\d|\d\d\d|\d\d|))(?:(T| )(\d\d(?:\d\d(?:\d\d(?:[.,]\d+)?)?)?)([+-]\d\d(?::?\d\d)?|\s*Z)?)?$/;
const TZ_REGEX = /Z|[+-]\d\d(?::?\d\d)?/;
const ISO_DATES: Array<[string, RegExp, boolean?]> = [
  ['YYYYYY-MM-DD', /[+-]\d{6}-\d\d-\d\d/],
  ['YYYY-MM-DD', /\d{4}-\d\d-\d\d/],
  ['GGGG-[W]WW-E', /\d{4}-W\d\d-\d/],
  ['GGGG-[W]WW', /\d{4}-W\d\d/, false],
  ['YYYY-DDD', /\d{4}-\d{3}/],
  ['YYYY-MM', /\d{4}-\d\d/, false],
  ['YYYYYYMMDD', /[+-]\d{10}/],
  ['YYYYMMDD', /\d{8}/],
  ['GGGG[W]WWE', /\d{4}W\d{3}/],
  ['GGGG[W]WW', /\d{4}W\d{2}/, false],
  ['YYYYDDD', /\d{7}/],
  ['YYYYMM', /\d{6}/, false],
  ['YYYY', /\d{4}/, false],
];
const ISO_TIMES: Array<[string, RegExp]> = [
  ['HH:mm:ss.SSSS', /\d\d:\d\d:\d\d\.\d+/],
  ['HH:mm:ss,SSSS', /\d\d:\d\d:\d\d,\d+/],
  ['HH:mm:ss', /\d\d:\d\d:\d\d/],
  ['HH:mm', /\d\d:\d\d/],
  ['HHmmss.SSSS', /\d\d\d\d\d\d\.\d+/],
  ['HHmmss,SSSS', /\d\d\d\d\d\d,\d+/],
  ['HHmmss', /\d\d\d\d\d\d/],
  ['HHmm', /\d\d\d\d/],
  ['HH', /\d\d/],
];
/** The offset token `parseIso` appends when the input has one. */
const ISO_ZONE = 'Z';
const RFC_2822 =
  /^(?:(Mon|Tue|Wed|Thu|Fri|Sat|Sun),?\s)?(\d{1,2})\s(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s(\d{2,4})\s(\d\d):(\d\d)(?::(\d\d))?\s(?:(UT|GMT|[ECMP][SD]T)|([Zz])|([+-]\d{4}))$/;
const OBS_OFFSETS: Record<string, number> = {
  UT: 0,
  GMT: 0,
  EDT: -4 * 60,
  EST: -5 * 60,
  CDT: -5 * 60,
  CST: -6 * 60,
  MDT: -6 * 60,
  MST: -7 * 60,
  PDT: -7 * 60,
  PST: -8 * 60,
};

const parseIso = (input: string): Date | undefined => {
  const match = EXTENDED_ISO.exec(input) || BASIC_ISO.exec(input);
  if (!match) return undefined;
  let dateFormat: string | undefined;
  let allowTime = true;
  for (const [fmt, re, time] of ISO_DATES) {
    if (re.exec(match[1])) {
      dateFormat = fmt;
      allowTime = time !== false;
      break;
    }
  }
  // moment: these shape failures set _isValid = false, which configFromString deletes before trying RFC 2822 and
  // then the `new Date(string)` fallback. Only a shape that parses goes on to the overflow check (invalid, no fallback).
  if (dateFormat == null) return undefined;
  let timeFormat: string | undefined;
  if (match[3]) {
    for (const [fmt, re] of ISO_TIMES) {
      if (re.exec(match[3])) {
        timeFormat = (match[2] || ' ') + fmt;
        break;
      }
    }
    if (timeFormat == null) return undefined;
  }
  if (!allowTime && timeFormat != null) return undefined;
  let tzFormat = '';
  if (match[4]) {
    if (TZ_REGEX.exec(match[4])) tzFormat = ISO_ZONE;
    else return undefined;
  }
  return parseWithFormat(input, dateFormat + (timeFormat || '') + tzFormat);
};

const parseRfc2822 = (input: string): Date | undefined => {
  const pre = input
    .replace(/\([^()]*\)|[\n\t]/g, ' ')
    .replace(/(\s\s+)/g, ' ')
    .replace(/^\s\s*/, '')
    .replace(/\s\s*$/, '');
  const match = RFC_2822.exec(pre);
  if (!match) return undefined;
  const yearNum = parseInt(match[4], 10);
  const year = yearNum <= 49 ? 2000 + yearNum : yearNum <= 999 ? 1900 + yearNum : yearNum;
  const parts = [
    year,
    MONTHS_SHORT.indexOf(match[3]),
    parseInt(match[2], 10),
    parseInt(match[5], 10),
    parseInt(match[6], 10),
    match[7] ? parseInt(match[7], 10) : 0,
  ];
  // createFromConfig runs checkOverflow on the parsed array
  if (
    parts[1] < 0 ||
    parts[2] < 1 ||
    parts[2] > daysInMonth(parts[0], parts[1]) ||
    parts[3] > 24 ||
    (parts[3] === 24 && (parts[4] !== 0 || parts[5] !== 0)) ||
    parts[4] > 59 ||
    parts[5] > 59
  )
    return invalid();
  if (match[1]) {
    const weekdayProvided = WEEKDAYS_SHORT.indexOf(match[1]);
    const weekdayActual = new Date(parts[0], parts[1], parts[2]).getDay();
    if (weekdayProvided !== weekdayActual) return invalid();
  }
  let tzm: number;
  if (match[8]) tzm = OBS_OFFSETS[match[8]];
  else if (match[9]) tzm = 0;
  else {
    const hm = parseInt(match[10], 10);
    const m = hm % 100;
    tzm = ((hm - m) / 100) * 60 + m;
  }
  const d = createUTCDate(parts[0], parts[1], parts[2], parts[3], parts[4], parts[5]);
  d.setUTCMinutes(d.getUTCMinutes() - tzm);
  return d;
};

/** `moment(input).toDate()` (Invalid Date where moment is invalid). */
export const parseLegacy = (input?: unknown): Date => {
  if (input === undefined) return new Date();
  if (input === null) return invalid();
  if (isForeignMoment(input)) return input.isValid() ? new Date(input.valueOf()) : invalid();
  if (isDateObject(input)) return new Date(input.getTime());
  if (typeof input === 'number') return new Date(input);
  if (isMomentLike(input)) return parseLegacy(input.toDate());
  if (typeof input === 'string') {
    if (input === '') return invalid();
    const asp = ASP_NET_JSON.exec(input);
    if (asp !== null) return new Date(+asp[1]);
    const iso = parseIso(input);
    if (iso) return iso;
    const rfc = parseRfc2822(input);
    if (rfc) return rfc;
    // moment's createFromInputFallback (it also logs a deprecation warning, dropped here: esbuild strips console)
    return new Date(input);
  }
  // other inputs (objects, arrays, booleans) are not used by Vanguard
  return invalid();
};

// ---------------------------------------------------------------------------------------------------------------------
// parsing: moment(string, format) non-strict, moment.utc(string, format)
const MATCH_1_TO_2 = /\d\d?/;
const MATCH_1_TO_3 = /\d{1,3}/;
const MATCH_1_TO_4 = /\d{1,4}/;
const MATCH_1_TO_6 = /[+-]?\d{1,6}/;
const MATCH_UNSIGNED = /\d+/;
const MATCH_SHORT_OFFSET = /Z|[+-]\d\d(?::?\d\d)?/gi;
const MATCH_WORD =
  /[0-9]{0,256}['a-z\u00A0-\u05FF\u0700-\uD7FF\uF900-\uFDCF\uFDF0-\uFF07\uFF10-\uFFEF]{1,256}|[\u0600-\u06FF/]{1,256}(\s*?[\u0600-\u06FF]{1,256}){1,2}/i;
const MATCH_MERIDIEM = /[ap]\.?m?\.?/i;

/** The call-site parse tokens (guarded) plus the tokens of the ISO formats above. */
const PARSE_REGEX: Record<string, RegExp> = {
  YYYYYY: MATCH_1_TO_6,
  YYYY: MATCH_1_TO_4,
  GGGG: MATCH_1_TO_4,
  MMM: MATCH_WORD,
  MM: MATCH_1_TO_2,
  M: MATCH_1_TO_2,
  DDD: MATCH_1_TO_3,
  DD: MATCH_1_TO_2,
  D: MATCH_1_TO_2,
  WW: MATCH_1_TO_2,
  E: /\d/,
  HH: MATCH_1_TO_2,
  hh: MATCH_1_TO_2,
  mm: MATCH_1_TO_2,
  ss: MATCH_1_TO_2,
  SSSS: MATCH_UNSIGNED,
  A: MATCH_MERIDIEM,
  Z: MATCH_SHORT_OFFSET,
};
/**
 * moment's format tokenizer, cut to the tokens above: a `[...]` literal, a token (longest first), or one character.
 * On every format Vanguard parses it splits exactly as moment's full tokenizer does.
 */
const PARSE_TOKENIZER = /\[[^[]*\]|YYYYYY|YYYY|GGGG|MMM|MM?|DDD|DD?|WW|E|HH|hh|mm|ss|SSSS|A|Z|[\s\S]/g;
const tokenize = (format: string): string[] => format.match(PARSE_TOKENIZER) ?? [];

export const SUPPORTED_PARSE_TOKENS: readonly string[] = [
  'YYYY',
  'MM',
  'M',
  'DD',
  'D',
  'MMM',
  'HH',
  'hh',
  'mm',
  'ss',
  'A',
];
/** The tokens of the ISO formats `parseLegacy` parses with (derived from the tables, so the guard sees changes). */
export const ISO_PARSE_TOKENS: readonly string[] = [
  ...new Set(
    [...ISO_DATES, ...ISO_TIMES, [ISO_ZONE]].flatMap(([fmt]) => tokenize(fmt)).filter((t) => /^[A-Za-z]+$/.test(t)),
  ),
];
export const PARSE_TABLE_TOKENS: readonly string[] = Object.keys(PARSE_REGEX);

const YEAR = 0;
const MONTH = 1;
const DATE = 2;
const HOUR = 3;
const MINUTE = 4;
const SECOND = 5;
const MILLISECOND = 6;

const toInt = (v: unknown): number => {
  const n = +(v as number);
  return n !== 0 && Number.isFinite(n) ? (n >= 0 ? Math.floor(n) : Math.ceil(n)) : 0;
};
const parseTwoDigitYear = (input: string) => toInt(input) + (toInt(input) > 68 ? 1900 : 2000);

const offsetFromString = (input: string): number | null => {
  const matches = `${input}`.match(MATCH_SHORT_OFFSET);
  if (matches === null) return null;
  const chunk = matches[matches.length - 1] || '';
  const parts = (`${chunk}`.match(/([-+]|\d\d)/gi) || ['-', 0, 0]) as Array<string | number>;
  const minutes = +(+parts[1] * 60) + toInt(parts[2]);
  return minutes === 0 ? 0 : parts[0] === '+' ? minutes : -minutes;
};

const monthIndex = (input: string): number | null => {
  const lower = input.toLowerCase();
  for (let i = 0; i < 12; i++) {
    if (lower.startsWith(MONTHS[i].toLowerCase()) || lower.startsWith(MONTHS_SHORT[i].toLowerCase())) return i;
  }
  return null;
};

/**
 * `moment(input, format)` (local) or `moment.utc(input, format)` (utc), non-strict, en locale. Returns the instant
 * (Invalid Date where moment is invalid). Reading the result in UTC or local afterwards is the caller's choice.
 */
export const parseWithFormat = (input: string, format: string, utc = false): Date => {
  const a: Array<number | undefined> = [];
  let tzm: number | undefined;
  let useUTC = utc;
  let empty = true;
  let invalidMonth = false;
  let meridiem: boolean | undefined;
  let meridiemParsed = false;
  let parsedDateParts = false;
  let dayOfYearInput: number | undefined;
  const week: { GG?: number; W?: number; E?: number } = {};

  let string = `${input}`;
  for (const token of tokenize(format)) {
    const regex = PARSE_REGEX[token];
    let parsedInput: string | undefined;
    if (regex) {
      regex.lastIndex = 0;
      parsedInput = (string.match(regex) || [])[0];
      regex.lastIndex = 0;
    } else {
      const literal = token.replace(/\\(\[)|\\(\])|\[([^\][]*)\]|\\(.)/g, (_m, p1, p2, p3, p4) => p1 || p2 || p3 || p4);
      parsedInput = string.includes(literal) && literal !== '' ? literal : undefined;
    }
    if (parsedInput) {
      string = string.slice(string.indexOf(parsedInput) + parsedInput.length);
    }
    if (!regex || !parsedInput) continue;
    empty = false;
    switch (token) {
      case 'M':
      case 'MM':
        a[MONTH] = toInt(parsedInput) - 1;
        parsedDateParts = true;
        break;
      case 'MMM': {
        const month = monthIndex(parsedInput);
        if (month != null) {
          a[MONTH] = month;
          parsedDateParts = true;
        } else invalidMonth = true;
        break;
      }
      case 'D':
      case 'DD':
        a[DATE] = toInt(parsedInput);
        parsedDateParts = true;
        break;
      case 'DDD':
        dayOfYearInput = toInt(parsedInput);
        break;
      case 'YYYY':
        a[YEAR] = parsedInput.length === 2 ? parseTwoDigitYear(parsedInput) : toInt(parsedInput);
        parsedDateParts = true;
        break;
      case 'YYYYYY':
        a[YEAR] = toInt(parsedInput);
        parsedDateParts = true;
        break;
      case 'GGGG':
        week.GG = toInt(parsedInput);
        break;
      case 'WW':
        week.W = toInt(parsedInput);
        break;
      case 'E':
        week.E = toInt(parsedInput);
        break;
      case 'HH':
      case 'hh':
        a[HOUR] = toInt(parsedInput);
        parsedDateParts = true;
        break;
      case 'A':
        meridiemParsed = true;
        meridiem = `${parsedInput}`.toLowerCase().charAt(0) === 'p';
        break;
      case 'mm':
        a[MINUTE] = toInt(parsedInput);
        parsedDateParts = true;
        break;
      case 'ss':
        a[SECOND] = toInt(parsedInput);
        parsedDateParts = true;
        break;
      case 'SSSS':
        a[MILLISECOND] = toInt(Number(`0.${parsedInput}`) * 1000);
        parsedDateParts = true;
        break;
      case 'Z':
        useUTC = true;
        tzm = offsetFromString(parsedInput) ?? undefined;
        break;
    }
  }

  if (empty || invalidMonth) return invalid();
  if (meridiemParsed && !parsedDateParts) return invalid();

  // meridiemFixWrap
  if (meridiemParsed && a[HOUR] != null) {
    const hour = a[HOUR]!;
    if (meridiem && hour < 12) a[HOUR] = hour + 12;
    else if (!meridiem && hour === 12) a[HOUR] = 0;
  }

  // configFromArray
  const now = new Date();
  const current = useUTC
    ? [now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()]
    : [now.getFullYear(), now.getMonth(), now.getDate()];

  let weekOverflow = false;
  if (week.GG != null || week.W != null || week.E != null) {
    const weekYear = week.GG ?? current[YEAR];
    const w = week.W ?? 1;
    const weekday = week.E ?? 1;
    if (w < 1 || w > weeksInYear(weekYear)) weekOverflow = true;
    if (weekday < 1 || weekday > 7) weekOverflow = true;
    const temp = dayOfYearFromWeeks(weekYear, w, weekday);
    a[YEAR] = temp.year;
    dayOfYearInput = temp.dayOfYear;
  }

  let overflowDayOfYear = false;
  if (dayOfYearInput != null) {
    const yearToUse = a[YEAR] ?? current[YEAR];
    if (dayOfYearInput > daysInYear(yearToUse) || dayOfYearInput === 0) overflowDayOfYear = true;
    const date = createUTCDate(yearToUse, 0, dayOfYearInput);
    a[MONTH] = date.getUTCMonth();
    a[DATE] = date.getUTCDate();
  }

  let i = 0;
  for (; i < 3 && a[i] == null; ++i) a[i] = current[i];
  for (; i < 7; i++) a[i] = a[i] == null ? (i === 2 ? 1 : 0) : a[i];

  const arr = a as number[];
  // checkOverflow
  const overflow =
    arr[MONTH] < 0 ||
    arr[MONTH] > 11 ||
    arr[DATE] < 1 ||
    arr[DATE] > daysInMonth(arr[YEAR], arr[MONTH]) ||
    arr[HOUR] < 0 ||
    arr[HOUR] > 24 ||
    (arr[HOUR] === 24 && (arr[MINUTE] !== 0 || arr[SECOND] !== 0 || arr[MILLISECOND] !== 0)) ||
    arr[MINUTE] < 0 ||
    arr[MINUTE] > 59 ||
    arr[SECOND] < 0 ||
    arr[SECOND] > 59 ||
    arr[MILLISECOND] < 0 ||
    arr[MILLISECOND] > 999;
  if (overflow || weekOverflow || (overflowDayOfYear && dayOfYearInput != null)) return invalid();

  let nextDay = false;
  if (arr[HOUR] === 24) {
    nextDay = true;
    arr[HOUR] = 0;
  }
  const d = (useUTC ? createUTCDate : createDate)(arr[0], arr[1], arr[2], arr[3], arr[4], arr[5], arr[6]);
  if (tzm != null) d.setUTCMinutes(d.getUTCMinutes() - tzm);
  if (nextDay) {
    // moment adds the day in the result's display mode: local for moment(), UTC for moment.utc()
    if (utc) d.setUTCDate(d.getUTCDate() + 1);
    else d.setDate(d.getDate() + 1);
  }
  return d;
};
