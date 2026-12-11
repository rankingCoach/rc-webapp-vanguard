import { CHART_PEAK_TOP_ROOM } from '@common/DesignLanguageAccent';
import { ApexOptions } from 'apexcharts';

/**
 * The line chart grid of the design language boards (SWP-14, SWP-15, SWP-16): dashed horizontal hairlines only, no
 * vertical lines. The hairline colour comes from the global chart rule under the attribute (P15).
 */
export const DESIGN_LANGUAGE_LINE_CHART_GRID: ApexOptions['grid'] = {
  show: true,
  strokeDashArray: 4,
  xaxis: { lines: { show: false } },
  yaxis: { lines: { show: true } },
};

/** The boards draw no value axis: the figure above the chart carries the number. */
export const DESIGN_LANGUAGE_LINE_CHART_Y_AXIS = { show: false, opposite: true, tickAmount: 4 };

/**
 * The grid of Vanguard's LineChartBase (its own options: vertical hairlines, no horizontal ones) with the room above
 * the plot that the accent peak marker needs (`CHART_PEAK_TOP_ROOM`), for a chart that keeps Vanguard's look and gets
 * the marker "Best result" (GST-43, GST-62). Vanguard spreads `options` shallowly, so a chart that passes `grid` passes
 * the whole grid.
 */
export const LINE_CHART_GRID_WITH_PEAK_ROOM: ApexOptions['grid'] = {
  show: true,
  borderColor: 'color-mix(in srgb, var(--fn-fg) 20%, transparent)',
  xaxis: { lines: { show: true } },
  yaxis: { lines: { show: false } },
  padding: { top: CHART_PEAK_TOP_ROOM },
};
