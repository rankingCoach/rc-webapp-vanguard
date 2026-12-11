import type { Meta, StoryObj } from '@storybook/react-vite';
import { createDatePickerRange } from '@vanguard/DateRangePicker/date-range-picker-utils/date-range-picker-utils';
import { expect, fn } from 'storybook/test';
import { GoogleInsightsDateRangeForm } from './GoogleInsightsDateRangeForm';

const maxDate = new Date(2026, 11, 11);
const meta = {
  title: 'Components/GoogleInsightsDateRangeForm',
  component: GoogleInsightsDateRangeForm,
  args: {
    minDate: new Date(2026, 0, 1),
    maxDate,
    ranges: [
      createDatePickerRange({
        id: 'recent',
        startDate: new Date(2026, 11, 1),
        endDate: maxDate,
        label: 'Recent',
        isDefault: true,
      }),
    ],
    onChange: fn(),
  },
} satisfies Meta<typeof GoogleInsightsDateRangeForm>;

export default meta;
type Story = StoryObj<typeof meta>;

export const DateRangeFormStory: Story = {
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('[data-slot="date-range-picker"]')).toBeVisible();
  },
};
