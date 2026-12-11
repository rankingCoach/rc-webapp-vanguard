import styles from './ChartPeakMarker.module.scss';
import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
import { translationService } from '@services/translation.service';
import { ApexOptions } from 'apexcharts';
import { ACCENT_PILL_LABELS, AccentPillKind } from '../AccentPill/accent-pill-labels';
import { ChartSeriesPoint, findChartPeakPoint } from './find-chart-peak-point';

type ApexPointAnnotation = NonNullable<NonNullable<ApexOptions['annotations']>['points']>[number];

/**
 * ApexCharts 3.35 draws a point annotation's `customSVG` (src/modules/annotations/PointsAnnotations.js: a group moved
 * to the point, the SVG as its content); its type file leaves the field out.
 */
export type ChartPeakApexPointAnnotation = ApexPointAnnotation & {
  customSVG: { SVG: string; cssClass: string; offsetX: number; offsetY: number };
};

/** `options.annotations` of an ApexCharts chart with the peak marker; assignable to `ApexOptions["annotations"]`. */
export type ChartPeakApexAnnotations = { points: ChartPeakApexPointAnnotation[] };

/** The box of the marker around the point: wide enough for a long word, its bottom 9 px under the point. */
const MARKER_BOX = { left: -100, top: -48, width: 200, height: 57 };

/**
 * Where the pill stands over the dot: centred, or, near the chart's ends, flush with the dot's outer edge so the pill
 * stays inside the chart (board SWP-56: at the right end the pill aligns right over the dot).
 */
export type ChartPeakMarkerAlignment = 'center' | 'start' | 'end';

/** The share of the x range at each end where the pill no longer fits centred (half a long pill at a phone width). */
const EDGE_SHARE = 0.15;

/** The pill's alignment for a peak at `x` of a series from `firstX` to `lastX`. */
export const getChartPeakMarkerAlignment = (x: number, firstX: number, lastX: number): ChartPeakMarkerAlignment => {
  if (lastX <= firstX) {
    return 'center';
  }
  const share = (x - firstX) / (lastX - firstX);
  if (share >= 1 - EDGE_SHARE) {
    return 'end';
  }
  if (share <= EDGE_SHARE) {
    return 'start';
  }
  return 'center';
};

/** The box's left edge per alignment: centred on the point, or ending (starting) 5 px past it, the dot's half width. */
const MARKER_BOX_LEFT: Record<ChartPeakMarkerAlignment, number> = {
  center: MARKER_BOX.left,
  end: -MARKER_BOX.width + 5,
  start: -5,
};

const STACK_ALIGNMENT_CLASS: Record<ChartPeakMarkerAlignment, string> = {
  center: '',
  end: ` ${styles.apexStackEnd}`,
  start: ` ${styles.apexStackStart}`,
};

/**
 * Room above the chart's plot area so a peak at the top keeps its pill inside the chart (px): the pill (20), the gap
 * (4) and half the dot (5) above the point, plus a little air. Add it to the chart's `grid.padding.top`.
 */
export const CHART_PEAK_TOP_ROOM = 36;

const escapeHtml = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * The marker as the HTML of an ApexCharts point annotation: the pill and the ringed dot of ChartPeakMarker, in a
 * `<foreignObject>` so they keep the part's CSS (the role variables, the pill's shape) instead of SVG attributes, which
 * cannot read CSS variables.
 */
export const buildChartPeakApexMarkerSvg = (label: string, alignment: ChartPeakMarkerAlignment = 'center'): string =>
  `<foreignObject x="${MARKER_BOX_LEFT[alignment]}" y="${MARKER_BOX.top}" width="${MARKER_BOX.width}" height="${MARKER_BOX.height}" style="overflow:visible">` +
  `<div xmlns="http://www.w3.org/1999/xhtml" class="${styles.apexStack}${STACK_ALIGNMENT_CLASS[alignment]}">` +
  `<span class="${styles.pill}"><span class="${styles.apexLabel}">${escapeHtml(label)}</span></span>` +
  `<i class="${styles.dot}" aria-hidden="true"></i>` +
  `</div></foreignObject>`;

/**
 * The peak marker of an ApexCharts chart (the app's LineChart, Vanguard's charts, the agents kit's ApexChart): the
 * highest point of the first series (`findChartPeakPoint`) as a point annotation, for the chart's `options.annotations`;
 * near the chart's ends the pill aligns with the dot's outer edge (`getChartPeakMarkerAlignment`).
 * Undefined while the design language is off or when the series has no peak. The chart needs `CHART_PEAK_TOP_ROOM` in
 * its `grid.padding.top`. Vanguard's LineChart keeps the options it got with the series, so pass both in one render.
 */
export const useChartPeakApexAnnotations = (
  points: ReadonlyArray<ChartSeriesPoint> | undefined,
  kind: AccentPillKind = 'bestResult',
): ChartPeakApexAnnotations | undefined => {
  const designLanguage = useHasDesignLanguageAttribute();
  const peakPoint = designLanguage && points ? findChartPeakPoint(points) : null;

  if (!peakPoint) {
    return undefined;
  }

  const peakAnnotation: ChartPeakApexPointAnnotation = {
    x: peakPoint.x,
    y: peakPoint.y,
    marker: { size: 0 },
    label: { text: '', borderWidth: 0 },
    customSVG: {
      SVG: buildChartPeakApexMarkerSvg(
        translationService.get(ACCENT_PILL_LABELS[kind]).value,
        getChartPeakMarkerAlignment(
          peakPoint.x,
          points?.[0]?.[0] ?? peakPoint.x,
          points?.[points.length - 1]?.[0] ?? peakPoint.x,
        ),
      ),
      cssClass: styles.apexMarker,
      offsetX: 0,
      offsetY: 0,
    },
  };

  return { points: [peakAnnotation] };
};
