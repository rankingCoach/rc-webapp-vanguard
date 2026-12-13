import type { Meta, StoryObj } from '@storybook/react';
import { expect, fn, userEvent, within } from 'storybook/test';

import { InsightsSummary } from './InsightsSummary';

const metric = (id: string, text: string, value: string) => ({
  text,
  value,
  infoText: text,
  testId: `ga-figure-${id}`,
});
const metrics = [
  metric('clicks', 'Clicks', '125'),
  metric('impressions', 'Impressions', '5,500'),
  metric('cpc', 'Avg. Cost per click', '€0.74'),
  metric('cost', 'Cost of Clicks', '€92.50'),
  metric('conversions', 'Total conversions', '21'),
  metric('conversion-rate', 'Avg. Conversion Rate', '16.8%'),
];

const meta = {
  title: 'Vanguard/Common/InsightsSummary',
  component: InsightsSummary,
  args: { metrics },
} satisfies Meta<typeof InsightsSummary>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Summary: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(within(canvas.getByTestId('ga-figure-cpc')).getByText('€0.74')).toBeInTheDocument();
    await expect(within(canvas.getByTestId('ga-figure-conversion-rate')).getByText('16.8%')).toBeInTheDocument();
  },
};

export const Loading: Story = { args: { isLoading: true } };
export const Report: Story = { ...Summary, args: { isReport: true } };

export const FailedRequest: Story = {
  args: {
    metrics: metrics.map((figure) => ({ ...figure, value: '–' })),
    error: { title: 'Something went wrong', text: 'Try again later.', retryLabel: 'Try again', onRetry: fn() },
  },
  beforeEach: () => {
    const previous = document.body.getAttribute('data-design-language');
    document.body.setAttribute('data-design-language', 'default');
    return () => {
      if (previous === null) document.body.removeAttribute('data-design-language');
      else document.body.setAttribute('data-design-language', previous);
    };
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getAllByText('–')).toHaveLength(6);
    await userEvent.click(canvas.getByRole('button', { name: 'Try again' }));
    await expect(args.error?.onRetry).toHaveBeenCalledOnce();
  },
};
