import { fireClickEvent, render, renderWithDesignLanguage, screen } from '@test-utils/test-utils';
import type { LineChartBaseProps } from '@vanguard/Charts/LineChart/LineChart';
import React from 'react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { PerformanceCard, PerformanceCardItem } from './PerformanceCard';

const charts: LineChartBaseProps[] = [];

vi.mock('@vanguard/Charts/LineChart/LineChart', () => ({
  LineChartBase: (props: LineChartBaseProps) => {
    charts.push(props);
    return <div data-testid={'line-chart-base'} />;
  },
}));

const DAY = 24 * 60 * 60 * 1000;
const START = Date.UTC(2026, 10, 8);
const buildPerformance = (values: number[]): [number, number | null][] =>
  values.map((value, index) => [START + index * DAY, value]);

const LIVE_LINK: PerformanceCardItem = {
  id: 'bl1x',
  title: 'The winter camp is here!',
  shortLink: 'https://rcl.ink/bl1x',
  shortLinkText: 'Shortened link',
  link: 'https://example.com/camps/winter-2026',
  linkText: 'Original link',
  linkStatusIsError: false,
  bottomPreviewLinkText: 'View post',
  creationDate: '2026-11-08 09:00:00',
  performance: buildPerformance([120, 310, 560, 820, 1130, 1482, 1500, 1600]),
  performanceTotal: 1482,
};

const BROKEN_LINK: PerformanceCardItem = {
  ...LIVE_LINK,
  id: 'bl4x',
  linkStatusIsError: true,
  linkStatusText: 'The link is broken or no longer exists.',
  performance: buildPerformance([0, 0, 0]),
  performanceTotal: 0,
};

const lastChart = () => charts[charts.length - 1];

describe('PerformanceCard', () => {
  beforeEach(() => {
    charts.length = 0;
  });

  describe('classic', () => {
    test('the links, the clicks legend, the bottom strip; the source link calls back', async () => {
      const onPreview = vi.fn();
      render(<PerformanceCard item={{ ...LIVE_LINK, bottomPreviewLinkOnClick: onPreview }} />);
      expect(screen.getByTestId('PerformanceCard_bl1x')).toBeInTheDocument();
      expect(screen.getByText('https://rcl.ink/bl1x')).toBeInTheDocument();
      expect(screen.getByText(LIVE_LINK.link as string).closest('a')).toHaveAttribute('href', LIVE_LINK.link);
      expect(screen.getByText('Clicks')).toBeInTheDocument();
      expect(screen.getByText('Created on')).toBeInTheDocument();
      expect(screen.queryByTestId('performance-card-total')).toBeNull();
      await fireClickEvent(screen.getByText('View post'));
      expect(onPreview).toHaveBeenCalledTimes(1);
    });

    test('a broken link: the danger notice in place of the link, the chart capped at 1 when all clicks are 0', () => {
      render(<PerformanceCard item={BROKEN_LINK} />);
      expect(screen.getByText('The link is broken or no longer exists.')).toBeInTheDocument();
      expect(screen.queryByText(LIVE_LINK.link as string)).toBeNull();
      expect(lastChart().options?.yaxis).toMatchObject({ min: 0, max: 1, opposite: true });
    });

    test('email render: no source link; without a date or status no bottom strip', () => {
      const { container } = render(
        <PerformanceCard item={{ ...LIVE_LINK, creationDate: undefined }} isEmailRender={true} />,
      );
      expect(screen.queryByText('View post')).toBeNull();
      expect(container.querySelector('[class*="bottom"]')).toBeNull();
    });
  });

  describe('design language look', () => {
    test('the figure, the original link in a new tab, the footer; the source link calls back', async () => {
      const onPreview = vi.fn();
      render(
        <PerformanceCard item={{ ...LIVE_LINK, bottomPreviewLinkOnClick: onPreview }} designLanguageLook={true} />,
      );
      expect(screen.getByTestId('performance-card-total')).toHaveTextContent('1.482');
      expect(screen.getByTestId('performance-card-original-link')).toHaveAttribute('target', '_blank');
      expect(screen.getByTestId('performance-card-created')).toBeInTheDocument();
      expect(screen.queryByTestId('link-performance-best-result')).toBeNull();
      await fireClickEvent(screen.getByTestId('performance-card-open-source'));
      expect(onPreview).toHaveBeenCalledTimes(1);
    });

    test('the accent chart: one accent line, no value axis, a few date labels', () => {
      render(<PerformanceCard item={LIVE_LINK} designLanguageLook={true} />);
      const chart = lastChart();
      expect(chart.colors).toEqual(['--sc-charts-01']);
      expect(chart.options?.yaxis).toMatchObject({ show: false, min: 0 });
      expect(chart.options?.yaxis).not.toHaveProperty('max');
      expect(chart.options?.xaxis).toMatchObject({ type: 'datetime', tickAmount: 6 });
    });

    test('a broken link: the reason tile, no original link, the chart capped at 1, every date labelled', () => {
      render(<PerformanceCard item={BROKEN_LINK} designLanguageLook={true} />);
      expect(screen.getByTestId('performance-card-error')).toHaveTextContent('The link is broken');
      expect(screen.queryByTestId('performance-card-original-link')).toBeNull();
      expect(lastChart().options?.yaxis).toMatchObject({ max: 1 });
      expect(lastChart().options?.xaxis).toMatchObject({ tickAmount: 'dataPoints' });
    });

    test('best result: the accent pill under the total with the attribute, none without', () => {
      const { unmount } = renderWithDesignLanguage(
        true,
        <PerformanceCard item={LIVE_LINK} designLanguageLook={true} isBestResult={true} />,
      );
      expect(screen.getByTestId('link-performance-best-result')).toBeInTheDocument();
      unmount();
      renderWithDesignLanguage(
        false,
        <PerformanceCard item={LIVE_LINK} designLanguageLook={true} isBestResult={true} />,
      );
      expect(screen.queryByTestId('link-performance-best-result')).toBeNull();
    });

    test('email render: no source link, the date stays', () => {
      render(<PerformanceCard item={LIVE_LINK} designLanguageLook={true} isEmailRender={true} />);
      expect(screen.queryByTestId('performance-card-open-source')).toBeNull();
      expect(screen.getByTestId('performance-card-created')).toBeInTheDocument();
    });
  });
});
