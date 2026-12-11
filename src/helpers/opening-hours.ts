import { OpeningHoursDayType } from '@common/OpeningTimes/OpeningTimes';

export const nextDayOfWeek: Record<string, string> = {
  mon: 'tue',
  tue: 'wed',
  wed: 'thu',
  thu: 'fri',
  fri: 'sat',
  sat: 'sun',
  sun: 'mon',
};

/**
 * Parses an opening-hours time value into minutes since midnight, or null when it is empty/unparsable.
 * Handles BOTH value formats that coexist in editor state: the API's 24h "HH:MM" strings (including the
 * "24:00" sentinel → 1440) and the picker-emitted 12h "hh:mm AM/PM" strings used in 12-hour-clock
 * countries — a raw string comparison of the two formats would be wrong there.
 */
export const openingHoursTimeToMinutes = (value: string): number | null => {
  const timeParts = value.trim().match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i);
  if (!timeParts) {
    return null;
  }
  let hours = parseInt(timeParts[1], 10);
  const minutes = parseInt(timeParts[2], 10);
  const meridiem = timeParts[3]?.toUpperCase();
  if (meridiem === 'AM' && hours === 12) {
    hours = 0;
  }
  if (meridiem === 'PM' && hours < 12) {
    hours += 12;
  }
  return hours * 60 + minutes;
};

/**
 * True when the interval runs past midnight into the next day (e.g. 18:00-02:00). A closing time of
 * exactly midnight ("00:00" / "12:00 AM") is NOT overnight — the backend stores it as a same-day
 * X-24:00 interval with no spill-over on the following day.
 */
export const isOvernightInterval = (from: string, to: string): boolean => {
  const fromMinutes = openingHoursTimeToMinutes(from);
  const toMinutes = openingHoursTimeToMinutes(to);
  return fromMinutes !== null && toMinutes !== null && toMinutes < fromMinutes && toMinutes !== 0;
};

/**
 * Joins the backend's split overnight pairs back together for display/editing (BUF-3457): the backend
 * stores an overnight interval (e.g. Wednesday 18:00-02:00) split at midnight into Wednesday 18:00-"24:00"
 * plus a Thursday 00:00-02:00 spill-over interval. This helper re-joins such a pair into one interval
 * ({ from: "18:00", to: "02:00" }) on the day the business opens and removes the spill-over from the
 * following day; a following day left with no intervals is shown as closed. The values must be the API's
 * 24h "HH:MM" strings (the state mappers copy them verbatim). Days marked openAllDay are never merged
 * into (they carry no intervals after backend normalization), and a 00:00-00:00 "open all day" marker
 * interval is never consumed as a spill-over. A merged day may legitimately end up with more than 2
 * intervals (Google imports have no per-day cap) — those are left as-is. Pure: returns copies, never
 * mutates the input (it is called both inside immer reducers and on plain locally-mapped arrays).
 */
export const mergeOvernightIntervalPairs = (days: OpeningHoursDayType[]): OpeningHoursDayType[] => {
  const mergedDays = days.map((day) => ({
    ...day,
    intervals: day.intervals.map((interval) => ({ ...interval })),
  }));
  const mergedDaysByDayOfWeek: Record<string, OpeningHoursDayType> = {};
  mergedDays.forEach((day) => {
    mergedDaysByDayOfWeek[day.dayOfWeek] = day;
  });
  mergedDays.forEach((day) => {
    if (!day.open || day.openAllDay) {
      return;
    }
    const intervalEndingAtMidnight = day.intervals.find((interval) => interval.to === '24:00');
    if (!intervalEndingAtMidnight) {
      return;
    }
    const followingDay = mergedDaysByDayOfWeek[nextDayOfWeek[day.dayOfWeek]];
    if (!followingDay || !followingDay.open || followingDay.openAllDay) {
      return;
    }
    const spillOverInterval = followingDay.intervals.find(
      (interval) => interval.from === '00:00' && interval.to !== '00:00' && interval.to !== '24:00',
    );
    if (!spillOverInterval) {
      return;
    }
    intervalEndingAtMidnight.to = spillOverInterval.to;
    followingDay.intervals = followingDay.intervals.filter((interval) => interval !== spillOverInterval);
    if (!followingDay.intervals.length) {
      followingDay.open = false;
    }
  });
  return mergedDays;
};

export const generateOpeningHoursDaysArray = (firstDayOfWeek: string = 'mon'): OpeningHoursDayType[] => {
  let daysOfWeek = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  if (firstDayOfWeek === 'sun') {
    daysOfWeek = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  }

  return daysOfWeek.map((item) => {
    const day: OpeningHoursDayType = {
      dayOfWeek: item,
      open: true,
      openAllDay: false,
      intervals: [{ from: '08:00', to: '18:00' }],
    };
    return day;
  });
};
