import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen } from '@test-utils/test-utils';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { DateRangePicker } from './DateRangePicker';

it('reports its initial range with automatic programmatic details', () => {
  const onValueChange = vi.fn();
  render(<DateRangePicker onValueChange={onValueChange} />);

  expect(onValueChange).toHaveBeenCalledExactlyOnceWith(
    { startDate: expect.any(Date), endDate: expect.any(Date) },
    { origin: 'AUTOMATIC', reason: 'imperative', source: 'programmatic', event: undefined },
  );
});

it.each(['mouse', 'keyboard'] as const)(
  'reports a manual calendar selection with its native %s event',
  async (source) => {
    const onValueChange = vi.fn();
    render(
      <DateRangePicker
        state="static-range-picker"
        startDate={new Date(2024, 1, 1)}
        endDate={new Date(2024, 1, 10)}
        onValueChange={onValueChange}
      />,
    );
    await userEvent.click(screen.getByTestId('datepicker-reference'));
    const popper = await screen.findByRole('tooltip');
    const day = [...popper.querySelectorAll('button.rdrDay:not(.rdrDayPassive)')].find(
      (item) => item.textContent === '12',
    );
    expect(day).toBeInTheDocument();
    onValueChange.mockClear();

    const event =
      source === 'mouse'
        ? new MouseEvent('mousedown', { bubbles: true })
        : new KeyboardEvent('keydown', { bubbles: true, key: 'Enter' });
    if (source === 'keyboard') Object.defineProperty(event, 'keyCode', { value: 13 });
    fireEvent(day!, event);

    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(
      { startDate: expect.any(Date), endDate: expect.any(Date) },
      { origin: 'MANUAL', reason: 'item-press', source, event },
    );
  },
);
