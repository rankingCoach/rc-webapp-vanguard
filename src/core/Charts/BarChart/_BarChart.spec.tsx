import '@testing-library/jest-dom/vitest';

import { translationService } from '@services/translation.service';
import { render, screen } from '@test-utils/test-utils';
import React from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { BarChart, BarChartProps } from './BarChart';

let lastOptions: any;

vi.mock('react-apexcharts', () => ({
  default: ({ options }: { options: any }) => {
    lastOptions = options;
    return null;
  },
}));

const baseProps: BarChartProps = {
  series: [{ name: '', data: [800, 430, 548] }],
  categories: ['a', 'b', 'c'],
  showLegend: true,
  customLegendItems: [],
};

const twoSeriesProps: BarChartProps = {
  ...baseProps,
  series: [
    { name: 'Like', data: [2, 1] },
    { name: 'Love', data: [3, 1] },
  ],
  categories: ['a', 'b'],
};

const tooltipHtml = (dataPointIndex: number, collapsedSeriesIndices: number[] = []): string =>
  lastOptions.tooltip.custom({
    series: [
      [1, 2, 3],
      [4, 5, 6],
    ],
    dataPointIndex,
    w: {
      config: {
        colors: ['c0', 'c1', 'c2'],
        series: [{ name: 'Like' }, { name: 'Love' }],
        xaxis: { categories: ['a', 'b', 'c'] },
      },
      globals: { collapsedSeriesIndices },
    },
  });

const rowColors = (html: string): string[] =>
  Array.from(html.matchAll(/background-color: ([^"]*)"/g), (match) => match[1]);

afterEach(() => vi.restoreAllMocks());

describe('BarChart component tests', () => {
  test('should render BarChart component', async () => {
    const testId = 'BarChart_testId1';
    render(
      <BarChart
        series={[{ name: '', data: [800, 430, 548, 470, 540] }]}
        categories={['5 stars', '4 stars', '3 stars', '2 stars', '1 stars']}
        colors={['--s400', '--s400', '--a2900', '--e500', '--e500']}
        showLegend={true}
        customLegendItems={['Good', 'Neutral', 'Bad']}
        legendFillColors={['--s400', '--a2900', '--e500']}
        testId={testId}
      />,
    );
    screen.getByTestId(testId);
  });
});

describe('BarChart defaults', () => {
  test('emits the default chart, bar, x-axis and y-axis options with no extra keys', () => {
    render(<BarChart {...baseProps} />);
    expect(lastOptions.chart).toStrictEqual({ stacked: false, toolbar: { show: false } });
    expect(lastOptions.plotOptions.bar).toStrictEqual({
      distributed: true,
      horizontal: false,
      columnWidth: '95%',
      borderRadius: 8,
      barHeight: '80%',
    });
    expect(lastOptions.xaxis).toStrictEqual({
      type: 'category',
      axisBorder: { show: false },
      categories: ['a', 'b', 'c'],
      labels: { show: true, style: { fontSize: '12px' } },
      tooltip: { enabled: false },
    });
    expect(lastOptions.yaxis).toStrictEqual({
      show: true,
      axisBorder: { show: true },
      opposite: true,
      labels: { show: true, style: { fontSize: '12px', fontFamily: 'var(--theme-typeface)', fontWeight: 400 } },
    });
  });

  test('keeps the default tooltip untitled with rows coloured by data point', () => {
    render(<BarChart {...baseProps} />);
    const html = tooltipHtml(1);
    expect(html).toMatch(/^<div class="tooltip"><div class="tooltip-row">/);
    expect(html).not.toContain('tooltip-title');
    expect(rowColors(html)).toEqual(['c1', 'c1']);
  });

  test('colours default tooltip rows by series when distributed is false', () => {
    render(<BarChart {...baseProps} distributed={false} />);
    expect(rowColors(tooltipHtml(1))).toEqual(['c0', 'c1']);
  });

  test('passes the raw value to yAxisDataFormatter', () => {
    const yAxisDataFormatter = vi.fn(() => 'formatted');
    render(<BarChart {...baseProps} yAxisDataFormatter={yAxisDataFormatter} />);
    lastOptions.yaxis.labels.formatter(2.6, 1);
    expect(yAxisDataFormatter).toHaveBeenCalledWith(2.6, 1);
  });

  test('shows the series total in the BigLegend', () => {
    render(<BarChart {...baseProps} />);
    expect(screen.getByTestId('BigLegendItem_FormattedNumber_TestId').textContent).toBe('1.78K');
  });

  test('translates categories through translationService', () => {
    const translate = translationService.get.bind(translationService);
    const translations: Record<string, string> = { a: 'Alpha', b: 'Beta', c: 'Gamma' };
    vi.spyOn(translationService, 'get').mockImplementation((key, replacements) =>
      translate(translations[key] ?? key, replacements),
    );
    render(<BarChart {...baseProps} />);
    expect(lastOptions.xaxis.categories).toEqual(['Alpha', 'Beta', 'Gamma']);
  });
});

describe('BarChart isStacked', () => {
  test('stacks the bars, forces distributed off, sets borderRadius 0 and adds mounted and updated handlers', () => {
    render(<BarChart {...baseProps} isStacked distributed />);
    expect(lastOptions.chart).toStrictEqual({
      stacked: true,
      toolbar: { show: false },
      events: { mounted: expect.any(Function), updated: expect.any(Function) },
    });
    expect(lastOptions.chart.events.updated).toBe(lastOptions.chart.events.mounted);
    expect(lastOptions.plotOptions.bar).toStrictEqual({
      distributed: false,
      horizontal: false,
      columnWidth: '95%',
      borderRadius: 0,
      barHeight: '80%',
    });
  });

  test('adds no chart events and keeps borderRadius 8 when isStacked is false', () => {
    render(<BarChart {...baseProps} isStacked={false} />);
    expect(lastOptions.chart).toStrictEqual({ stacked: false, toolbar: { show: false } });
    expect(lastOptions.plotOptions.bar.borderRadius).toBe(8);
  });

  test('titles the default tooltip with the category at dataPointIndex', () => {
    render(<BarChart {...baseProps} isStacked />);
    expect(tooltipHtml(1)).toContain('<div class="tooltip"><p class="tooltip-title">b</p><div class="tooltip-row">');
  });

  test('colours tooltip rows by series index even when distributed is passed', () => {
    render(<BarChart {...baseProps} isStacked distributed />);
    expect(rowColors(tooltipHtml(1))).toEqual(['c0', 'c1']);
  });

  test.each([true, false])('omits legend-hidden series from the default tooltip (isStacked %s)', (isStacked) => {
    render(<BarChart {...baseProps} isStacked={isStacked} distributed={false} />);
    const html = tooltipHtml(1, [0]);
    expect(rowColors(html)).toEqual(['c1']);
    expect(html).not.toContain('>Like<');
  });

  test('keeps the customTooltipFormatter tooltip untitled', () => {
    render(<BarChart {...baseProps} isStacked customTooltipFormatter={() => 'custom'} />);
    expect(tooltipHtml(1)).toBe('<div class="tooltip custom-tooltip">custom</div>');
  });
});

describe('BarChart integerYAxis', () => {
  test('sets min, max, tickAmount and decimalsInFloat from the largest value', () => {
    render(<BarChart {...twoSeriesProps} integerYAxis />);
    expect(lastOptions.yaxis).toMatchObject({ min: 0, max: 3, tickAmount: 3, decimalsInFloat: 0 });
  });

  test('scales to the largest column sum when stacked', () => {
    render(<BarChart {...twoSeriesProps} integerYAxis isStacked />);
    expect(lastOptions.yaxis).toMatchObject({ min: 0, max: 5, tickAmount: 5, decimalsInFloat: 0 });
  });

  test('rounds y labels to whole numbers', () => {
    render(<BarChart {...baseProps} integerYAxis />);
    expect(lastOptions.yaxis.labels.formatter(2.6, 1)).toBe('3');
  });

  test('passes the rounded value to yAxisDataFormatter', () => {
    const yAxisDataFormatter = vi.fn(() => 'formatted');
    render(<BarChart {...baseProps} integerYAxis yAxisDataFormatter={yAxisDataFormatter} />);
    expect(lastOptions.yaxis.labels.formatter(2.6, 1)).toBe('formatted');
    expect(yAxisDataFormatter).toHaveBeenCalledWith(3, 1);
  });
});

describe('BarChart xaxisTickAmount', () => {
  test.each([8, 0])('xaxisTickAmount %i sets x-axis tickAmount and unrotated labels', (xaxisTickAmount) => {
    render(<BarChart {...baseProps} xaxisTickAmount={xaxisTickAmount} />);
    expect(lastOptions.xaxis.tickAmount).toBe(xaxisTickAmount);
    expect(lastOptions.xaxis.labels.rotate).toBe(0);
  });
});

describe('BarChart bigLegendProps', () => {
  test('overrides currentNumber and passes previousNumber and showPercentage through', () => {
    render(
      <BarChart {...baseProps} bigLegendProps={{ currentNumber: 123, previousNumber: 100, showPercentage: true }} />,
    );
    expect(screen.getByTestId('BigLegendItem_FormattedNumber_TestId').textContent).toBe('123');
    expect(screen.getByText('23.0%')).toBeInTheDocument();
  });
});
