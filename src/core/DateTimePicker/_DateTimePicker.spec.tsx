import { appScreen, render } from '@test-utils/test-utils';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { describe, expect, test, vi } from 'vitest';

import { pasteDate, serializedDateInput } from '../DatePicker/date-picker-sections.test-helper';
import { DateTimePicker } from './DateTimePicker';

describe('DateTimePicker', () => {
  test('renders date and time pickers', () => {
    render(<DateTimePicker locale="en_US" labelDate="Date Picker" labelTime="Time Picker" />);

    expect(appScreen.getByRole('group', { name: 'Date Picker' })).toBeInTheDocument();
    expect(appScreen.getByRole('combobox', { name: 'Time Picker' })).toBeInTheDocument();
  });

  test('calls onValueChange when date or time changes', async () => {
    const onValueChange = vi.fn();
    const { container } = render(<DateTimePicker locale="en_US" onValueChange={onValueChange} />);
    onValueChange.mockClear();

    pasteDate(serializedDateInput(container), '03/15/2024');
    await userEvent.click(appScreen.getByRole('combobox'));
    await userEvent.click(await appScreen.findByRole('option', { name: '12:00' }));

    expect(onValueChange).toHaveBeenCalledTimes(2);
    expect(onValueChange).toHaveBeenLastCalledWith(new Date(2024, 2, 15, 12), expect.objectContaining({
      date: new Date(2024, 2, 15).getTime() / 1000,
      time: '12:00',
    }));
  });
});
