import { formatHours } from '@helpers/format-utils';
import { OpeningHoursDayIntervalType, OpeningHoursDayType } from './OpeningTimes';

/**
 * Helper function to format time intervals
 */
export const formatIntervals = (intervals: OpeningHoursDayIntervalType[], showAmPm: boolean): string => {
  if (!intervals || intervals.length === 0) return '';
  return intervals
    .map((interval) => {
      const from = formatHours(interval.from, showAmPm);
      const to = formatHours(interval.to, showAmPm);
      return `${from} - ${to}`;
    })
    .join(', ');
};

/**
 * Helper function to check if two days have identical hours
 */
export const haveSameHours = (day1: OpeningHoursDayType, day2: OpeningHoursDayType): boolean => {
  if (day1.open !== day2.open) return false;
  if (day1.openAllDay !== day2.openAllDay) return false;
  if (!day1.open) return true; // Both closed
  if (day1.openAllDay) return true; // Both open all day

  // Compare intervals
  const intervals1 = day1.intervals || [];
  const intervals2 = day2.intervals || [];
  if (intervals1.length !== intervals2.length) return false;
  return intervals1.every((interval1, index) => {
    const interval2 = intervals2[index];
    return interval1.from === interval2.from && interval1.to === interval2.to;
  });
};

/**
 * Helper function to capitalize a day name
 */
export const capitalizeDayName = (dayOfWeek: string): string => {
  if (!dayOfWeek) return '';
  return dayOfWeek.charAt(0).toUpperCase() + dayOfWeek.slice(1);
};

/**
 * Helper function to format a group of days
 */
export const formatGroup = (
  group: OpeningHoursDayType[],
  showAmPm: boolean,
): { firstDay: string; lastDay: string | null; hours: string } => {
  const firstDay = group[0];
  const lastDay = group[group.length - 1];

  const firstDayLabel = capitalizeDayName(firstDay.dayOfWeek);
  const lastDayLabel = group.length > 1 ? capitalizeDayName(lastDay.dayOfWeek) : null;

  let hours = '';
  if (!firstDay.open) {
    hours = 'Closed';
  } else if (firstDay.openAllDay) {
    hours = 'Open 24h';
  } else {
    hours = formatIntervals(firstDay.intervals, showAmPm);
  }

  return { firstDay: firstDayLabel, lastDay: lastDayLabel, hours };
};

/**
 * Helper function to consolidate consecutive days with same hours
 */
export const consolidateDays = (
  openingHoursDays: OpeningHoursDayType[],
  showAmPm: boolean,
): { firstDay: string; lastDay: string | null; hours: string }[] => {
  if (!openingHoursDays || openingHoursDays.length === 0) return [];

  const result: { firstDay: string; lastDay: string | null; hours: string }[] = [];
  let currentGroup: OpeningHoursDayType[] = [openingHoursDays[0]];

  for (let i = 1; i < openingHoursDays.length; i++) {
    const currentDay = openingHoursDays[i];
    const lastDayInGroup = currentGroup[currentGroup.length - 1];

    if (haveSameHours(lastDayInGroup, currentDay)) {
      currentGroup.push(currentDay);
    } else {
      // Finalize current group
      result.push(formatGroup(currentGroup, showAmPm));
      currentGroup = [currentDay];
    }
  }

  // Finalize last group
  result.push(formatGroup(currentGroup, showAmPm));

  return result;
};
