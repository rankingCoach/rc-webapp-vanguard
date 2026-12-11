import '@testing-library/jest-dom/vitest';
import { act, fireEvent, render, screen } from '@test-utils/test-utils';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { DatePicker } from './DatePicker';

const start = new Date(2026, 0, 15, 12).valueOf();

it('reports a keyboard field edit with its native event', () => {
  const onValueChange = vi.fn();
  render(<DatePicker locale="en-US" value={start} onValueChange={onValueChange} />);
  const month = screen.getByRole('spinbutton', { name: 'Month' });
  act(() => month.focus());
  const event = new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true });
  fireEvent(month, event);

  expect(onValueChange).toHaveBeenCalledExactlyOnceWith(
    new Date(2026, 1, 15, 12).valueOf(),
    expect.objectContaining({ reason: 'input-change', source: 'keyboard', event }),
  );
  expect(onValueChange.mock.calls[0][1]).not.toHaveProperty('cancel');
});

it('reports a pointer day selection with its native event', async () => {
  const onValueChange = vi.fn();
  render(<DatePicker locale="en-US" value={start} onValueChange={onValueChange} />);
  await userEvent.click(screen.getByRole('spinbutton', { name: 'Day' }));
  const day = await screen.findByRole('gridcell', { name: '16', exact: true });
  const event = new MouseEvent('click', { bubbles: true });
  fireEvent(day, event);

  expect(onValueChange).toHaveBeenCalledExactlyOnceWith(
    new Date(2026, 0, 16, 12).valueOf(),
    expect.objectContaining({ reason: 'item-press', source: 'mouse', event }),
  );
  expect(onValueChange.mock.calls[0][1]).not.toHaveProperty('cancel');
});
