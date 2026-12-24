import type { Meta, StoryObj } from '@storybook/react';
import { page } from '@test-utils/storybook-browser-events';
import { expectClassicPaint } from '@test-utils/storybook-preset-styles';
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
    await expectClassicPaint(canvasElement, 'figures');
  },
};

// Long German labels and large amounts in the width of a phone card: no figure may run into the next one.
export const PhoneLongFigures: Story = {
  args: {
    metrics: [
      metric('clicks', 'Anzahl der Klicks', '1.234.567'),
      metric('impressions', 'Impressionen insgesamt', '12.345.678'),
      metric('cpc', 'Durchschnittliche Kosten pro Klick', '0,74 €'),
      metric('cost', 'Gesamtkosten der Klicks', '1.234.567,89 €'),
      metric('conversions', 'Conversions insgesamt', '21.000'),
      metric('conversion-rate', 'Durchschnittliche Konversionsrate', '16,8 %'),
    ],
  },
  render: (args) => (
    <div style={{ maxWidth: 280 }}>
      <InsightsSummary {...args} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const previousViewport = [window.innerWidth, window.innerHeight] as const;
    try {
      await page.viewport(360, 844);
      for (const figure of within(canvasElement).getAllByTestId(/^ga-figure-/)) {
        const { right } = figure.getBoundingClientRect();
        for (const text of figure.querySelectorAll('[data-slot="text"]')) {
          const range = document.createRange();
          range.selectNodeContents(text);
          await expect(range.getBoundingClientRect().right, text.textContent ?? '').toBeLessThanOrEqual(right + 0.5);
        }
      }
      await expectClassicPaint(canvasElement, 'phone');
    } finally {
      await page.viewport(...previousViewport);
    }
  },
};

export const Loading: Story = { args: { isLoading: true } };
export const Report: Story = { ...Summary, args: { isReport: true } };

export const FailedRequest: Story = {
  args: {
    metrics: metrics.map((figure) => ({ ...figure, value: '–' })),
    error: { title: 'Something went wrong', text: 'Try again later.', retryLabel: 'Try again', onRetry: fn() },
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getAllByText('–')).toHaveLength(6);
    await userEvent.click(canvas.getByRole('button', { name: 'Try again' }));
    await expect(args.error?.onRetry).toHaveBeenCalledOnce();
    await expectClassicPaint(canvas.getByTestId('ga-insights-error'), 'error');
  },
};
