import { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { VanguardEnvironmentProvider } from '@vanguard/VanguardEnvironment/VanguardEnvironment';
import React from 'react';
import { LineChart, type lineChartSeriesType } from './LineChart';

const DAY = 86_400_000;
const START = Date.UTC(2025, 0, 1);

const series: lineChartSeriesType[] = [
  { name: 'Visits', data: [0, 1, 2, 3, 4, 5, 6].map((day) => [START + day * DAY, 100 + day * 15]) },
  { name: 'Calls', data: [0, 1, 2, 3, 4, 5, 6].map((day) => [START + day * DAY, 40 + (day % 3) * 10]) },
];

export default {
  ...SbDecorator({
    title: 'BuildingBlocks/LineChart',
    component: LineChart,
  }),
};

type Story = StoryObj<typeof LineChart>;

export const Filled: Story = {
  args: { series, chartTitle: 'Visits and calls' },
};

export const Loading: Story = {
  args: { series: [], isLoading: true, chartTitle: 'Visits and calls' },
};

export const Empty: Story = {
  args: { series: [], chartTitle: 'Visits and calls' },
};

export const EnglishLocale: Story = {
  args: { series, chartTitle: 'Visits and calls' },
  render: (args) => (
    <VanguardEnvironmentProvider value={{ locale: 'en-US' }}>
      <LineChart {...args} />
    </VanguardEnvironmentProvider>
  ),
};
