import { formatDateBasedOnLocale } from '@helpers/format-date-based-on-locale';
import { render } from '@testing-library/react';
import type { LineChartBaseProps } from '@vanguard/Charts/LineChart/LineChart';
import { VanguardEnvironmentProvider } from '@vanguard/VanguardEnvironment/VanguardEnvironment';
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LineChart } from './LineChart';

const received: { props?: LineChartBaseProps } = {};

vi.mock('@vanguard/Charts/LineChart/LineChart', () => ({
  LineChartBase: (props: LineChartBaseProps) => {
    received.props = props;
    return <div data-testid="line-chart-base" />;
  },
}));

const DATE = new Date(2025, 0, 2, 12, 0);
const SERIES = [{ name: 'Series A', data: [[DATE.getTime(), 120]] }] as LineChartBaseProps['series'];

describe('LineChart', () => {
  beforeEach(() => {
    received.props = undefined;
  });

  it('formats tooltip and axis dates in the environment locale', () => {
    render(
      <VanguardEnvironmentProvider value={{ locale: 'en-US' }}>
        <LineChart series={SERIES} />
      </VanguardEnvironmentProvider>,
    );

    expect(received.props?.tooltipDateFormatter?.(DATE)).toBe(
      formatDateBasedOnLocale(DATE, { locale: 'en-US', type: 'date' }),
    );
    expect(received.props?.labelDateFormatter?.(DATE)).toBe(
      formatDateBasedOnLocale(DATE, { locale: 'en-US', type: 'date-line-chart-xaxis' }),
    );
  });

  it('defaults to de-DE without a provider', () => {
    render(<LineChart series={SERIES} />);

    expect(received.props?.tooltipDateFormatter?.(DATE)).toBe('02.01.2025');
  });

  it('keeps formatters passed by the caller and forwards the other props', () => {
    const tooltipDateFormatter = vi.fn(() => 'tooltip');
    const labelDateFormatter = vi.fn(() => 'label');

    render(
      <LineChart series={SERIES} tooltipDateFormatter={tooltipDateFormatter} labelDateFormatter={labelDateFormatter} />,
    );

    expect(received.props?.tooltipDateFormatter).toBe(tooltipDateFormatter);
    expect(received.props?.labelDateFormatter).toBe(labelDateFormatter);
    expect(received.props?.series).toBe(SERIES);
  });
});
