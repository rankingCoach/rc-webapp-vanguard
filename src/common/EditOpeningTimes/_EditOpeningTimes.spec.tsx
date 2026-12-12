import '@testing-library/jest-dom/vitest';
import { render, screen, within } from '@test-utils/test-utils';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { EditOpeningTimes } from './EditOpeningTimes';

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => vi.stubGlobal('ResizeObserver', ResizeObserverStub));
afterEach(() => vi.unstubAllGlobals());

const monday = { dayOfWeek: 'mon', open: true, openAllDay: false, intervals: [{ from: '18:00', to: '02:00' }] };

test('shows overnight and imported-hours notices only in the selected-hours mode', () => {
  const days = [
    { ...monday, intervals: [...monday.intervals, { from: '09:00', to: '11:00' }, { from: '12:00', to: '13:00' }] },
  ];
  const props = {
    days,
    showAmPm: false,
    intervalIssues: [{ dayOfWeek: 'mon', message: 'Monday hours overlap Tuesday.' }],
  };
  const { rerender } = render(<EditOpeningTimes {...props} alwaysOpen={false} />);
  expect(screen.getByText('Monday hours overlap Tuesday.')).toBeInTheDocument();
  expect(screen.getByText(/some directories allow only two time slots/i)).toBeInTheDocument();
  expect(screen.getByRole('combobox', { name: /to \(next day\)/i })).toBeInTheDocument();

  rerender(<EditOpeningTimes {...props} alwaysOpen />);
  expect(screen.getByText(/your business is open 24 hours a day/i)).toBeInTheDocument();
  expect(screen.queryByText('Monday hours overlap Tuesday.')).not.toBeInTheDocument();
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
});

test('reports mode and interval intent without editing the supplied days', async () => {
  const user = userEvent.setup();
  const onAlwaysOpenChange = vi.fn();
  const onIntervalsChange = vi.fn();
  render(
    <EditOpeningTimes
      days={[monday]}
      alwaysOpen={false}
      showAmPm={false}
      onAlwaysOpenChange={onAlwaysOpenChange}
      onIntervalsChange={onIntervalsChange}
    />,
  );

  const row = within(screen.getByTestId('business-profile-edit-ot-day-mon'));
  await user.click(row.getByRole('button', { name: 'Add hours' }));
  expect(onIntervalsChange).toHaveBeenCalledExactlyOnceWith('mon', [
    { from: '18:00', to: '02:00' },
    { from: '02:00', to: '' },
  ]);
  expect(monday.intervals).toHaveLength(1);
  await user.click(screen.getByRole('radio', { name: 'Always open' }));
  expect(onAlwaysOpenChange).toHaveBeenCalledExactlyOnceWith(true);
});
