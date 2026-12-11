import { SbDecorator } from '@test-utils/get-storybook-decorator';
import React from 'react';
import { OpeningHoursDayType, OpeningTimes, OpeningTimesProps } from './OpeningTimes';

export default {
  ...SbDecorator({
    title: 'BuildingBlocks/OpeningTimes',
    component: OpeningTimes,
  }),
};

const day = (dayOfWeek: string, from: string, to: string): OpeningHoursDayType => ({
  dayOfWeek,
  open: true,
  openAllDay: false,
  intervals: [{ from, to }],
});

const closed = (dayOfWeek: string): OpeningHoursDayType => ({
  dayOfWeek,
  open: false,
  openAllDay: false,
  intervals: [],
});

const week: OpeningHoursDayType[] = [
  day('monday', '09:00', '17:00'),
  day('tuesday', '09:00', '17:00'),
  day('wednesday', '09:00', '17:00'),
  day('thursday', '10:00', '18:00'),
  { dayOfWeek: 'friday', open: true, openAllDay: true, intervals: [] },
  closed('saturday'),
  closed('sunday'),
];

const base: OpeningTimesProps = {
  alwaysOpen: false,
  noHoursAvailable: false,
  openingHoursDays: week,
  showAmPm: false,
};

export const Week = () => <OpeningTimes {...base} />;

export const AlwaysOpen = () => <OpeningTimes {...base} alwaysOpen />;

export const NoHoursAvailable = () => <OpeningTimes {...base} noHoursAvailable />;

export const Simplified = () => <OpeningTimes {...base} simplified />;

export const SimplifiedMaxRows = () => <OpeningTimes {...base} simplified maxRows={2} />;

export const SimplifiedNoHours = () => <OpeningTimes {...base} simplified noHoursAvailable />;
