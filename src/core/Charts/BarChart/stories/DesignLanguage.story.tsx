import { ChartLegendLine } from '@common/ChartLegendLine/ChartLegendLine';
import { withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, waitFor, within } from 'storybook/test';
import { BarChart } from '../BarChart';
import type { Story } from './_BarChart.default';

const seriesColors = ['--sc-charts-01', '--sc-charts-02', '--sc-charts-03'];

const designLanguage = (themeColor?: string, fallbackScheme?: 'light' | 'dark', look = '') => () => {
  const { body, documentElement } = document;
  const previous = body.getAttribute('data-design-language');
  const styles = documentElement.style;
  const previousScheme = styles.colorScheme;
  const colorNames = fallbackScheme
    ? [...seriesColors, '--p500', '--agent-glow-accent', '--agent-glow-accent-rgb', '--sc-charts-02-rgb', '--sc-charts-03-rgb']
    : seriesColors;
  const previousColors = colorNames.map((name) => [name, styles.getPropertyValue(name), styles.getPropertyPriority(name)] as const);
  body.setAttribute('data-design-language', look);
  for (const name of colorNames) styles.setProperty(name, 'initial');
  if (themeColor) styles.setProperty(seriesColors[0], themeColor);
  // Set the scheme before BarChart resolves colors for ApexCharts during render.
  if (fallbackScheme) styles.colorScheme = fallbackScheme;
  return () => {
    if (previous === null) body.removeAttribute('data-design-language');
    else body.setAttribute('data-design-language', previous);
    styles.colorScheme = previousScheme;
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
    <span data-testid="series-1" style={{ color: 'var(--vgk-role-accent)' }} />
    <span data-testid="series-2" style={{ color: 'var(--vgk-role-data-alt)' }} />
    <span data-testid="series-3" style={{ color: 'var(--vgk-role-data-third)' }} />
    <span data-testid="alternate-channels" style={{ color: 'rgb(var(--vanguard-chart-02-rgb))' }} />
    <span data-testid="third-channels" style={{ color: 'rgb(var(--vanguard-chart-03-rgb))' }} />
    <span data-testid="grid" style={{ color: 'var(--fn-divider-gl, #e6eaf0)' }} />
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

const fallbackSeries = (scheme: 'light' | 'dark', themeColor?: string, look = ''): Story => ({
  globals: { theme: scheme },
  beforeEach: designLanguage(themeColor, scheme, look),
  render,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const chart = canvas.getByTestId('chart');
    const dark = scheme === 'dark';
    const designLanguageColors = dark
      ? [themeColor ? '143, 225, 233' : '53, 140, 255', '147, 161, 255', '52, 223, 223']
      : ['0, 106, 133', '123, 79, 214', '0, 172, 231'];
    const expected = look === 'default'
      ? [themeColor ? '185, 0, 0' : '142, 197, 255', '43, 127, 255', '21, 93, 252']
      : designLanguageColors;
    await waitFor(() => {
      const bars = [...chart.querySelectorAll('.apexcharts-bar-area')].slice(0, 3);
      expect(bars.map((bar) => getComputedStyle(bar).fill)).toEqual(expected.map((channels) => `rgba(${channels}, 0.85)`));
      const dots = seriesColors.map((_, index) => canvas.getByTestId(`chart-legend-line-${index}`).firstElementChild!);
      expect(dots.map((dot) => getComputedStyle(dot).backgroundColor)).toEqual(expected.map((channels) => `rgb(${channels})`));
      expect(document.documentElement.getAttribute('data-color-scheme')).toBe(scheme);
      expect(getComputedStyle(canvas.getByTestId('alternate-channels')).color).toBe(`rgb(${expected[1]})`);
      expect(getComputedStyle(canvas.getByTestId('third-channels')).color).toBe(`rgb(${expected[2]})`);
    });
    document.documentElement.style.setProperty('--agent-glow-accent-rgb', '51, 102, 153');
    await expect(getComputedStyle(canvas.getByTestId('third-channels')).color).toBe('rgb(51, 102, 153)');
  },
});

export const FallbackSeriesLight = fallbackSeries('light');
export const FallbackSeriesDark = fallbackSeries('dark');
export const ThemedSeriesDark = fallbackSeries('dark', 'light-dark(#b90000, #8fe1e9)');
export const ShadcnSeriesLight = fallbackSeries('light', undefined, 'default');
export const ShadcnSeriesDark = fallbackSeries('dark', undefined, 'default');
export const ShadcnThemedSeries = fallbackSeries('light', '#b90000', 'default');

export const RepaintsOnSchemeChange: Story = {
  globals: { theme: 'light' },
  beforeEach: designLanguage(undefined, 'light'),
  render,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const chart = canvas.getByTestId('chart');
    const { documentElement: html } = document;
    const previousScheme = html.style.colorScheme;
    const previousAttribute = html.getAttribute('data-color-scheme');

    const assertPaint = async (channels: string[]) => {
      await waitFor(() => {
        expect(canvas.getByTestId('chart')).toBe(chart);
        const bars = [...chart.querySelectorAll('.apexcharts-bar-area')].slice(0, 3);
        expect(bars.map((bar) => getComputedStyle(bar).fill)).toEqual(channels.map((color) => `rgba(${color}, 0.85)`));
        const dots = seriesColors.map((_, index) => canvas.getByTestId(`chart-legend-line-${index}`).firstElementChild!);
        expect(dots.map((dot) => getComputedStyle(dot).backgroundColor)).toEqual(channels.map((color) => `rgb(${color})`));
      });
    };
    const light = ['0, 106, 133', '123, 79, 214', '0, 172, 231'];
    const dark = ['53, 140, 255', '147, 161, 255', '52, 223, 223'];

    try {
      await assertPaint(light);
      html.style.colorScheme = 'dark';
      html.setAttribute('data-color-scheme', 'dark');
      await assertPaint(dark);
      html.style.colorScheme = 'light';
      html.setAttribute('data-color-scheme', 'light');
      await assertPaint(light);
    } finally {
      html.style.colorScheme = previousScheme;
      if (previousAttribute === null) html.removeAttribute('data-color-scheme');
      else html.setAttribute('data-color-scheme', previousAttribute);
    }
  },
};

const hostlessSeries = (scheme: 'light' | 'dark', resellerFourth?: string): Story => ({
  globals: { theme: scheme },
  beforeEach: () => {
    const restoreTheme = withoutStorybookTheme();
    const restoreLook = designLanguage(undefined, scheme, 'default')();
    const styles = document.documentElement.style;
    const fourth = '--sc-charts-04';
    const previous = styles.getPropertyValue(fourth);
    const priority = styles.getPropertyPriority(fourth);
    if (resellerFourth) styles.setProperty(fourth, resellerFourth);
    return () => {
      if (previous) styles.setProperty(fourth, previous, priority);
      else styles.removeProperty(fourth);
      restoreLook();
      restoreTheme();
    };
  },
  render: () => (
    <BarChart
      testId="hostless-chart"
      series={[{ name: 'Visits', data: [25, 50, 75, 35, 40, 60] }]}
      categories={['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun']}
      showLegend={false}
      showBigLegend={false}
      customLegendItems={[]}
    />
  ),
  play: async ({ canvasElement }) => {
    const chart = within(canvasElement).getByTestId('hostless-chart');
    await waitFor(() => expect([...chart.querySelectorAll('.apexcharts-bar-area')].map((bar) => getComputedStyle(bar).fill)).toEqual([
      'rgba(142, 197, 255, 0.85)', 'rgba(43, 127, 255, 0.85)', 'rgba(21, 93, 252, 0.85)',
      resellerFourth ? 'rgba(18, 52, 86, 0.85)' : 'rgba(20, 71, 230, 0.85)',
      'rgba(25, 60, 184, 0.85)', 'rgba(142, 197, 255, 0.85)',
    ]));
  },
});

export const HostlessDefaultSeriesLight = hostlessSeries('light');
export const HostlessDefaultSeriesDark = hostlessSeries('dark');
export const HostlessSeriesWithResellerSlot = hostlessSeries('light', '#123456');
