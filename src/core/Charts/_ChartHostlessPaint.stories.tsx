import type { Meta, StoryObj } from '@storybook/react-vite';
import { userEvent } from '@test-utils/storybook-browser-events';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, waitFor, within } from 'storybook/test';
import { IconNames } from '../Icon/IconNames';
import { BarChart } from './BarChart/BarChart';
import { ChartTabs } from './ChartTabs/ChartTabs';
import { LineChartBase } from './LineChart/LineChart';

const meta = { title: 'Vanguard/Charts/Hostless paint' } satisfies Meta;
export default meta;
type Story = StoryObj;

/**
 * ApexCharts redraws (and replaces) the bar paths while it animates in, so a hover aimed at one path element can wait on
 * a detached node (measured: "element is not stable", then "detached from the DOM" for the whole timeout under load).
 * The story draws its charts without animation (ApexCharts' global `window.Apex` defaults) and re-queries the bar on
 * every hover attempt.
 */
const withoutApexAnimation = () => {
  const host = window as unknown as { Apex?: Record<string, unknown> };
  const before = host.Apex;
  host.Apex = { ...before, chart: { ...(before?.chart as object), animations: { enabled: false } } };
  return () => {
    host.Apex = before;
  };
};

export const ChartDetails: Story = {
  beforeEach: [withoutStorybookTheme, withoutApexAnimation],
  render: () => (
    <div style={{ width: 440 }}>
      <ChartTabs testId="chart-tabs" tabs={[
        { name: 'Visits', icon: IconNames.lineChart },
        { name: 'Reviews', icon: IconNames.user },
      ]} />
      <BarChart
        testId="bar"
        series={[{ name: 'Visits', data: [25, 50] }]}
        categories={['Jan', 'Feb']}
        customLegendItems={[]}
        showLegend={false}
        showBigLegend={false}
      />
      <LineChartBase
        testId="line"
        showChartHeader={false}
        showBigLegend={false}
        height="170px"
        series={[{ name: 'Reviews', data: [[Date.UTC(2026, 0, 1), 25], [Date.UTC(2026, 1, 1), 50]] }]}
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const tabs = canvas.getByTestId('chart-tabs');
    const bar = canvas.getByTestId('bar');
    const line = canvas.getByTestId('line');
    await waitFor(() => {
      expect(bar.querySelector('.apexcharts-bar-area')).toBeTruthy();
      expect(line.querySelector('.apexcharts-legend-text')).toBeTruthy();
    });
    await waitFor(
      async () => {
        await userEvent.hover(bar.querySelector('.apexcharts-bar-area')!, { timeout: 2000 });
        expect(bar.querySelector('.apexcharts-tooltip.apexcharts-active .tooltip')).toBeTruthy();
      },
      { timeout: 12000 },
    );
    const tooltip = bar.querySelector('.apexcharts-tooltip .tooltip')!;
    const label = tooltip.querySelector('.tooltip-text')!;
    const legend = line.querySelector('.apexcharts-legend-text')!;
    const palette = readPresetStyles(() => ({
      tabs: getComputedStyle(tabs).borderTopColor,
      tooltip: [getComputedStyle(tooltip).backgroundColor, getComputedStyle(label).color],
      legend: getComputedStyle(legend).color,
    }));
    expect.soft(palette.shadcnLight).toEqual({
      tabs: 'oklch(0.922 0 0)',
      tooltip: ['oklch(0.145 0 0)', 'oklch(1 0 0)'],
      legend: 'oklch(0.145 0 0)',
    });
    expect(palette.shadcnDark).toEqual({
      tabs: 'oklch(1 0 0 / 0.1)',
      tooltip: ['oklch(0.985 0 0)', 'oklch(0.145 0 0)'],
      legend: 'oklch(0.985 0 0)',
    });
  },
};
