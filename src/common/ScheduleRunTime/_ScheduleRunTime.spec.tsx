import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { ScheduleRunTime } from './ScheduleRunTime';

test('renders nothing for a missing or invalid schedule instant', () => {
  const { container, rerender } = render(<ScheduleRunTime labelKey="Will run" date={null} exactDateTime="" />);
  expect(container).toBeEmptyDOMElement();
  rerender(<ScheduleRunTime labelKey="Will run" date={new Date(NaN)} exactDateTime="" />);
  expect(container).toBeEmptyDOMElement();
});

test('exposes the exact time and replaces the future-tense label when overdue', () => {
  render(
    <ScheduleRunTime
      labelKey="Will run"
      overdueLabelKey="Waiting for retry"
      date={new Date('2020-04-15T16:30:00Z')}
      exactDateTime="15 April 2020, 19:30"
    />,
  );
  expect(screen.getByText('Waiting for retry')).toBeInTheDocument();
  expect(screen.getByText('15 April 2020, 19:30')).toBeInTheDocument();
  expect(screen.queryByText('Will run')).not.toBeInTheDocument();
});
