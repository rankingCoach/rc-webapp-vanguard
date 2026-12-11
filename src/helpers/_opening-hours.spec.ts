import { OpeningHoursDayType } from '@common/OpeningTimes/OpeningTimes';
import { mergeOvernightIntervalPairs } from '@helpers/opening-hours';
import { describe, expect, it } from 'vitest';

const buildDay = (
  dayOfWeek: string,
  intervals: { from: string; to: string }[],
  overrides: Partial<OpeningHoursDayType> = {},
): OpeningHoursDayType => ({
  dayOfWeek,
  open: overrides.open ?? (intervals.length > 0 || !!overrides.openAllDay),
  openAllDay: overrides.openAllDay ?? false,
  intervals,
});

const buildWeek = (
  daysByDayOfWeek: Record<string, OpeningHoursDayType>,
  firstDayOfWeek = 'mon',
): OpeningHoursDayType[] => {
  const daysOfWeek =
    firstDayOfWeek === 'sun'
      ? ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']
      : ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  return daysOfWeek.map((dayOfWeek) => daysByDayOfWeek[dayOfWeek] ?? buildDay(dayOfWeek, []));
};

const intervalsOfDay = (days: OpeningHoursDayType[], dayOfWeek: string) =>
  days.find((day) => day.dayOfWeek === dayOfWeek)?.intervals;

const dayOf = (days: OpeningHoursDayType[], dayOfWeek: string) => days.find((day) => day.dayOfWeek === dayOfWeek);

describe('mergeOvernightIntervalPairs', () => {
  it('merges a split overnight pair and closes the emptied following day', () => {
    const week = buildWeek({
      wed: buildDay('wed', [{ from: '18:00', to: '24:00' }]),
      thu: buildDay('thu', [{ from: '00:00', to: '02:00' }]),
    });

    const mergedWeek = mergeOvernightIntervalPairs(week);

    expect(intervalsOfDay(mergedWeek, 'wed')).toEqual([{ from: '18:00', to: '02:00' }]);
    expect(intervalsOfDay(mergedWeek, 'thu')).toEqual([]);
    expect(dayOf(mergedWeek, 'thu')?.open).toBe(false);
  });

  it("does not consume the following day's own slot when the head simply closes at midnight", () => {
    const week = buildWeek({
      wed: buildDay('wed', [{ from: '20:00', to: '24:00' }]),
      thu: buildDay('thu', [{ from: '09:00', to: '17:00' }]),
    });

    const mergedWeek = mergeOvernightIntervalPairs(week);

    expect(intervalsOfDay(mergedWeek, 'wed')).toEqual([{ from: '20:00', to: '24:00' }]);
    expect(intervalsOfDay(mergedWeek, 'thu')).toEqual([{ from: '09:00', to: '17:00' }]);
  });

  it('never merges into an openAllDay following day', () => {
    const week = buildWeek({
      wed: buildDay('wed', [{ from: '18:00', to: '24:00' }]),
      thu: buildDay('thu', [], { openAllDay: true, open: true }),
    });

    const mergedWeek = mergeOvernightIntervalPairs(week);

    expect(intervalsOfDay(mergedWeek, 'wed')).toEqual([{ from: '18:00', to: '24:00' }]);
    expect(dayOf(mergedWeek, 'thu')?.openAllDay).toBe(true);
    expect(dayOf(mergedWeek, 'thu')?.open).toBe(true);
  });

  it('never consumes a 00:00-00:00 open-all-day marker interval as a spill-over', () => {
    const week = buildWeek({
      wed: buildDay('wed', [{ from: '18:00', to: '24:00' }]),
      thu: buildDay('thu', [
        { from: '00:00', to: '00:00' },
        { from: '10:00', to: '14:00' },
      ]),
    });

    const mergedWeek = mergeOvernightIntervalPairs(week);

    expect(intervalsOfDay(mergedWeek, 'wed')).toEqual([{ from: '18:00', to: '24:00' }]);
    expect(intervalsOfDay(mergedWeek, 'thu')).toEqual([
      { from: '00:00', to: '00:00' },
      { from: '10:00', to: '14:00' },
    ]);
  });

  it('wraps sunday into monday even though monday sits FIRST in the array', () => {
    const week = buildWeek({
      sun: buildDay('sun', [{ from: '18:00', to: '24:00' }]),
      mon: buildDay('mon', [
        { from: '00:00', to: '02:00' },
        { from: '09:00', to: '17:00' },
      ]),
    });

    const mergedWeek = mergeOvernightIntervalPairs(week);

    expect(intervalsOfDay(mergedWeek, 'sun')).toEqual([{ from: '18:00', to: '02:00' }]);
    expect(intervalsOfDay(mergedWeek, 'mon')).toEqual([{ from: '09:00', to: '17:00' }]);
  });

  it('merges consecutive overnight days and closes only the last following day', () => {
    const week = buildWeek({
      wed: buildDay('wed', [{ from: '18:00', to: '24:00' }]),
      thu: buildDay('thu', [
        { from: '00:00', to: '02:00' },
        { from: '18:00', to: '24:00' },
      ]),
      fri: buildDay('fri', [{ from: '00:00', to: '02:00' }]),
    });

    const mergedWeek = mergeOvernightIntervalPairs(week);

    expect(intervalsOfDay(mergedWeek, 'wed')).toEqual([{ from: '18:00', to: '02:00' }]);
    expect(intervalsOfDay(mergedWeek, 'thu')).toEqual([{ from: '18:00', to: '02:00' }]);
    expect(intervalsOfDay(mergedWeek, 'fri')).toEqual([]);
    expect(dayOf(mergedWeek, 'fri')?.open).toBe(false);
  });

  it("keeps the following day's genuine extra slots when it stored 3 intervals", () => {
    const week = buildWeek({
      wed: buildDay('wed', [{ from: '18:00', to: '24:00' }]),
      thu: buildDay('thu', [
        { from: '00:00', to: '02:00' },
        { from: '09:00', to: '12:00' },
        { from: '13:00', to: '17:00' },
      ]),
    });

    const mergedWeek = mergeOvernightIntervalPairs(week);

    expect(intervalsOfDay(mergedWeek, 'wed')).toEqual([{ from: '18:00', to: '02:00' }]);
    expect(intervalsOfDay(mergedWeek, 'thu')).toEqual([
      { from: '09:00', to: '12:00' },
      { from: '13:00', to: '17:00' },
    ]);
  });

  it("finds the spill-over by value even when it sits LAST in the following day's list", () => {
    const week = buildWeek({
      sun: buildDay('sun', [{ from: '18:00', to: '24:00' }]),
      mon: buildDay('mon', [
        { from: '09:00', to: '17:00' },
        { from: '00:00', to: '02:00' },
      ]),
    });

    const mergedWeek = mergeOvernightIntervalPairs(week);

    expect(intervalsOfDay(mergedWeek, 'sun')).toEqual([{ from: '18:00', to: '02:00' }]);
    expect(intervalsOfDay(mergedWeek, 'mon')).toEqual([{ from: '09:00', to: '17:00' }]);
  });

  it('produces the same logical result in both firstDayOfWeek array orders', () => {
    const daysByDayOfWeek = () => ({
      wed: buildDay('wed', [{ from: '18:00', to: '24:00' }]),
      thu: buildDay('thu', [{ from: '00:00', to: '02:00' }]),
    });

    const mergedMondayFirst = mergeOvernightIntervalPairs(buildWeek(daysByDayOfWeek(), 'mon'));
    const mergedSundayFirst = mergeOvernightIntervalPairs(buildWeek(daysByDayOfWeek(), 'sun'));

    for (const mergedWeek of [mergedMondayFirst, mergedSundayFirst]) {
      expect(intervalsOfDay(mergedWeek, 'wed')).toEqual([{ from: '18:00', to: '02:00' }]);
      expect(intervalsOfDay(mergedWeek, 'thu')).toEqual([]);
    }
  });

  it('never mutates the input days', () => {
    const week = buildWeek({
      wed: buildDay('wed', [{ from: '18:00', to: '24:00' }]),
      thu: buildDay('thu', [{ from: '00:00', to: '02:00' }]),
    });
    const weekSnapshot = JSON.parse(JSON.stringify(week));

    mergeOvernightIntervalPairs(week);

    expect(week).toEqual(weekSnapshot);
  });
});
