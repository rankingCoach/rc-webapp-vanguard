import { ApexOptions } from 'apexcharts';
import { useFormatDateBasedOnLocale } from '@custom-hooks/use-format-date-based-on-locale';
import {
  DESIGN_LANGUAGE_LINE_CHART_GRID,
  DESIGN_LANGUAGE_LINE_CHART_Y_AXIS,
} from '@helpers/design-language-line-chart-options';

/** About a week apart on a 30-day series, as the boards show; a shorter series labels every day. */
const DATE_LABEL_COUNT = 6;

/** Room at the chart's sides so the first and the last date label are not cut (px, ApexCharts grid padding). */
const DATE_LABEL_SIDE_ROOM = 16;

/**
 * The line chart options of the design language boards (SWP-14, SWP-15, SWP-16), passed as the chart's `options`:
 * dashed horizontal hairlines, no value axis, and a date axis with a few unrotated labels. Vanguard spreads `options`
 * shallowly, so the x axis here is complete (datetime, no ticks, no border, the app's locale date as Vanguard's
 * wrapper formats it) instead of a patch of Vanguard's.
 */
export const useDesignLanguageLineChartOptions = (pointCount: number): ApexOptions => {
  const formatDateBasedOnLocale = useFormatDateBasedOnLocale();

  return {
    grid: {
      ...DESIGN_LANGUAGE_LINE_CHART_GRID,
      padding: { left: DATE_LABEL_SIDE_ROOM, right: DATE_LABEL_SIDE_ROOM },
    },
    yaxis: DESIGN_LANGUAGE_LINE_CHART_Y_AXIS,
    xaxis: {
      type: 'datetime',
      tickAmount: pointCount > DATE_LABEL_COUNT + 1 ? DATE_LABEL_COUNT : 'dataPoints',
      axisTicks: { show: false },
      axisBorder: { show: false },
      tooltip: { enabled: false },
      crosshairs: { show: true },
      labels: {
        rotate: 0,
        hideOverlappingLabels: true,
        showDuplicates: false,
        formatter: (_value, timestamp) =>
          !timestamp || timestamp < 1e9 ? '' : formatDateBasedOnLocale(new Date(timestamp), 'date-line-chart-xaxis'),
      },
    },
  };
};
