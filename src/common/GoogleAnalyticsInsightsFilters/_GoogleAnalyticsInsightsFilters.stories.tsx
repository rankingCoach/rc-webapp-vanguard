import type { Meta, StoryObj } from '@storybook/react';
import { createDatePickerRange } from '@vanguard/DateRangePicker/date-range-picker-utils/date-range-picker-utils';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { GoogleAnalyticsInsightsFilters } from './GoogleAnalyticsInsightsFilters';

const startDate = new Date(2026, 9, 1);
const endDate = new Date(2026, 9, 15);
const meta = {
  title: 'Vanguard/Common/GoogleAnalyticsInsightsFilters',
  component: GoogleAnalyticsInsightsFilters,
  args: {
    properties: [
      { id: 21, title: 'Main Property', description: 'example.com' },
      { id: 42, title: 'Blog Property', description: 'example.com/blog' },
    ],
    selectedPropertyId: 21,
    ranges: [
      createDatePickerRange({ startDate: new Date(2026, 8, 1), endDate: new Date(2026, 8, 15), label: 'Previous report', isDefault: true }),
      createDatePickerRange({ startDate, endDate, label: 'Current report', adjustStartDate: false }),
    ],
    onPropertyChange: fn(),
    onDateRangeChange: fn(),
  },
} satisfies Meta<typeof GoogleAnalyticsInsightsFilters>;

export default meta;
type Story = StoryObj<typeof meta>;

export const WithProperties: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const select = canvas.getByRole('combobox');
    await expect(select).toHaveTextContent('Main Property');
    await userEvent.click(select);
    const options = within(await within(document.body).findByRole('listbox'));
    await userEvent.click(options.getByRole('option', { name: /Blog Property/ }));
    await expect(args.onPropertyChange).toHaveBeenCalledOnce();
    await expect(args.onPropertyChange).toHaveBeenCalledWith(42);
  },
};

export const DateOnlyDark: Story = {
  globals: { theme: 'dark' },
  args: { properties: [] },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(document.documentElement).toHaveAttribute('data-color-scheme', 'dark'));
    await expect(canvas.queryByRole('combobox')).not.toBeInTheDocument();
    await userEvent.click(canvas.getByTestId('rangeselector-reference-input'));
    const presets = within(await within(document.body).findByRole('tooltip'));
    await userEvent.click(presets.getByRole('button', { name: 'Current report' }));
    await expect(args.onDateRangeChange).toHaveBeenLastCalledWith(
      { startDate, endDate },
      expect.objectContaining({ origin: 'MANUAL', reason: 'item-press' }),
    );
  },
};
