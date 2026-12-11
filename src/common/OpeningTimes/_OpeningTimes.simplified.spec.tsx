import '@testing-library/jest-dom/vitest';
import { render, screen } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';
import { OpeningHoursDayType, OpeningTimes } from './OpeningTimes';
import { consolidateDays } from './OpeningTimes.helpers';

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

describe('OpeningTimes helpers', () => {
  it('consolidates consecutive days with identical hours', () => {
    expect(consolidateDays(week, false)).toEqual([
      { firstDay: 'Monday', lastDay: 'Wednesday', hours: '09:00 - 17:00' },
      { firstDay: 'Thursday', lastDay: null, hours: '10:00 - 18:00' },
      { firstDay: 'Friday', lastDay: null, hours: 'Open 24h' },
      { firstDay: 'Saturday', lastDay: 'Sunday', hours: 'Closed' },
    ]);
  });
});

describe('OpeningTimes simplified', () => {
  it('renders consolidated rows, truncated to maxRows with the more indicator', () => {
    render(
      <OpeningTimes
        openingHoursDays={week}
        showAmPm={false}
        alwaysOpen={false}
        noHoursAvailable={false}
        simplified
        maxRows={2}
        testId={'ot'}
      />,
    );
    expect(screen.getByText('Monday')).toBeInTheDocument();
    expect(screen.getByText('Wednesday')).toBeInTheDocument();
    expect(screen.getByText('10:00 - 18:00 ...')).toBeInTheDocument();
    expect(screen.queryByText('Friday')).toBeNull();
  });

  it('shows No Hours when no hours are available', () => {
    render(<OpeningTimes openingHoursDays={[]} showAmPm={false} alwaysOpen={false} simplified noHoursAvailable />);
    expect(screen.getByText('No Hours')).toBeInTheDocument();
  });

  it('keeps the per-day list when not simplified', () => {
    const { container } = render(
      <OpeningTimes openingHoursDays={week} showAmPm={false} alwaysOpen={false} noHoursAvailable={false} />,
    );
    expect(container.querySelector('[data-slot="opening-times"]')).not.toBeNull();
  });
});
