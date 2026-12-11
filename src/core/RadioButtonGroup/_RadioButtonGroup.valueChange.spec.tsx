import { render, screen } from '@test-utils/test-utils';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

import type { ChangeDetails } from '../../primitives/core/change-details';
import { RadioButtonGroup } from './RadioButtonGroup';

const options = [
  { labelText: 'Annual', value: 'year' },
  { labelText: 'Monthly', value: 'month' },
  { labelText: 'Weekly', value: 'week', disabled: true },
];

const annual = () => screen.getByTestId('radio-button0');
const monthly = () => screen.getByTestId('radio-button1');

describe('RadioButtonGroup value changes', () => {
  it('cancels a label click before updating the DOM or the uncontrolled selection', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn((_value: string, details: ChangeDetails<'item-press'>) => details.cancel());
    const props = { name: 'period', options, defaultValue: 'year', onValueChange };
    const { rerender } = render(<RadioButtonGroup {...props} />);

    await user.click(screen.getByText('Monthly'));

    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('month', expect.objectContaining({
      reason: 'item-press', source: 'mouse', event: expect.any(MouseEvent), canceled: true,
    }));
    expect(annual()).toBeChecked();
    expect(monthly()).not.toBeChecked();
    rerender(<RadioButtonGroup {...props} />);
    expect(annual()).toBeChecked();
    expect(monthly()).not.toBeChecked();

    onValueChange.mockImplementation(() => {});
    await user.click(screen.getByText('Monthly'));
    expect(monthly()).toBeChecked();
    expect(annual()).not.toBeChecked();

    onValueChange.mockClear();
    await user.click(screen.getByText('Weekly'));
    expect(onValueChange).not.toHaveBeenCalled();
    expect(monthly()).toBeChecked();
  });

  it('treats null as a controlled empty value, even when defaultValue is set', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const props = { name: 'period', options, defaultValue: 'year', onValueChange };
    const { rerender } = render(<RadioButtonGroup {...props} value={null} />);

    expect(annual()).not.toBeChecked();
    await user.click(screen.getByText('Monthly'));

    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('month', expect.objectContaining({ canceled: false }));
    expect(monthly()).not.toBeChecked();
    rerender(<RadioButtonGroup {...props} value="month" />);
    expect(monthly()).toBeChecked();
  });

  it('selects a null-valued option when the controlled host echoes it', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const props = { name: 'period', options: [...options, { labelText: 'Any', value: null }], onValueChange };
    const { rerender } = render(<RadioButtonGroup {...props} value="year" />);
    const anyOption = screen.getByTestId('radio-button3');

    await user.click(screen.getByText('Any'));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(null, expect.objectContaining({ canceled: false }));
    expect(annual()).toBeChecked();
    expect(anyOption).not.toBeChecked();

    rerender(<RadioButtonGroup {...props} value={null} />);
    expect(annual()).not.toBeChecked();
    expect(anyOption).toBeChecked();
  });

  it('starts empty with a null-valued option unless a default is supplied', () => {
    const props = { name: 'period', options: [...options, { labelText: 'Any', value: null }] };
    const { unmount } = render(<RadioButtonGroup {...props} />);
    expect(screen.getByTestId('radio-button3')).not.toBeChecked();

    unmount();
    render(<RadioButtonGroup {...props} defaultValue={null} />);
    expect(screen.getByTestId('radio-button3')).toBeChecked();
  });

  it('lets an explicit undefined value start uncontrolled without a selection', async () => {
    const user = userEvent.setup();
    render(<RadioButtonGroup name="period" options={options} value={undefined} />);

    expect(annual()).not.toBeChecked();
    expect(monthly()).not.toBeChecked();
    await user.click(screen.getByText('Monthly'));
    expect(monthly()).toBeChecked();
  });
});
