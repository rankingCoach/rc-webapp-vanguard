import { ChartLegendLine } from '@common/ChartLegendLine/ChartLegendLine';
import { expect, waitFor, within } from 'storybook/test';
import { BarChart } from '../BarChart';
import type { Story } from './_BarChart.default';

const seriesColors = ['--sc-charts-01', '--sc-charts-02', '--sc-charts-03'];

const designLanguage = (themeColor?: string) => () => {
  const { body, documentElement } = document;
  const previous = body.getAttribute('data-design-language');
  const styles = documentElement.style;
  const previousColors = seriesColors.map((name) => [name, styles.getPropertyValue(name), styles.getPropertyPriority(name)] as const);
  body.setAttribute('data-design-language', '');
  for (const name of seriesColors) styles.setProperty(name, 'initial');
  if (themeColor) styles.setProperty(seriesColors[0], themeColor);
  return () => {
    if (previous === null) body.removeAttribute('data-design-language');
    else body.setAttribute('data-design-language', previous);
    for (const [name, value, priority] of previousColors) {
      if (value) styles.setProperty(name, value, priority);
      else styles.removeProperty(name);
    }
  };
};

const render = () => (
  <div style={{ width: 540 }}>
    <BarChart
      testId="chart"
      series={[{ name: 'Visits', data: [25, 50, 75] }]}
      categories={['Jan', 'Feb', 'Mar']}
      showLegend={false}
      showBigLegend={false}
      customLegendItems={[]}
    />
    <ChartLegendLine series={seriesColors.map((color, index) => ({
      key: String(index),
      label: `Series ${index + 1}`,
      value: String(index),
      color: `var(${color})`,
      translateLabel: false,
    }))} />
    <span data-testid="series-1" style={{ color: 'var(--dl-accent)' }} />
    <span data-testid="series-2" style={{ color: 'var(--dl-data-alt)' }} />
    <span data-testid="series-3" style={{ color: 'var(--dl-data-third)' }} />
    <span data-testid="grid" style={{ color: 'var(--dl-line)' }} />
  </div>
);

export const DefaultSeries: Story = {
  beforeEach: designLanguage(),
  render,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const chart = canvas.getByTestId('chart');
    await waitFor(() => {
      const expected = seriesColors.map((_, index) => getComputedStyle(canvas.getByTestId(`series-${index + 1}`)).color);
      const bars = [...chart.querySelectorAll('.apexcharts-bar-area')].slice(0, 3);
      expect(bars.map((bar) => getComputedStyle(bar).fill)).toEqual(
        expected.map((color) => color.replace(/^rgb\((.*)\)$/, 'rgba($1, 0.85)')),
      );
      const dots = seriesColors.map((_, index) => canvas.getByTestId(`chart-legend-line-${index}`).firstElementChild!);
      expect(dots.map((dot) => getComputedStyle(dot).backgroundColor)).toEqual(expected);
    });
  },
};

export const ThemedSeriesAndAxes: Story = {
  beforeEach: designLanguage('#b90000'),
  render,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const chart = canvas.getByTestId('chart');
    await waitFor(() => {
      const bar = chart.querySelector('.apexcharts-bar-area')!;
      const dot = canvas.getByTestId('chart-legend-line-0').firstElementChild!;
      const grid = chart.querySelector('.apexcharts-gridline')!;
      const label = chart.querySelector('.apexcharts-xaxis-label')!;
      expect(getComputedStyle(bar).fill).toBe('rgba(185, 0, 0, 0.85)');
      expect(getComputedStyle(dot).backgroundColor).toBe('rgb(185, 0, 0)');
      expect(getComputedStyle(grid).stroke).toBe(getComputedStyle(canvas.getByTestId('grid')).color);
      expect(getComputedStyle(label).fontSize).toBe('11px');
    });
  },
};
