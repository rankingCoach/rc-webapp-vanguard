import { DESIGN_LANGUAGE_BODY_ATTRIBUTE } from '@helpers/is-design-language';
import '@testing-library/jest-dom/vitest';
import { render, renderHook, screen } from '@test-utils/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { ChartPeakMarker } from './ChartPeakMarker';
import { ChartSeriesPoint, findChartPeakPoint } from './find-chart-peak-point';
import {
  buildChartPeakApexMarkerSvg,
  getChartPeakMarkerAlignment,
  useChartPeakApexAnnotations,
} from './use-chart-peak-apex-annotations';

const SERIES: ChartSeriesPoint[] = [
  [1, 4],
  [2, 9],
  [3, null],
  [4, 6],
];

describe('findChartPeakPoint', () => {
  it('finds the highest value of the period', () => {
    expect(findChartPeakPoint(SERIES)).toEqual({ x: 2, y: 9 });
  });

  it('gives a tie to the latest point', () => {
    expect(
      findChartPeakPoint([
        [1, 9],
        [2, 3],
        [3, 9],
      ]),
    ).toEqual({ x: 3, y: 9 });
  });

  it('finds no peak in a flat, empty, zero or one-point series', () => {
    expect(
      findChartPeakPoint([
        [1, 5],
        [2, 5],
      ]),
    ).toBeNull();
    expect(findChartPeakPoint([])).toBeNull();
    expect(
      findChartPeakPoint([
        [1, 0],
        [2, null],
        [3, 0],
      ]),
    ).toBeNull();
    expect(findChartPeakPoint([[1, 7]])).toBeNull();
  });
});

describe('ChartPeakMarker', () => {
  afterEach(() => {
    document.body.removeAttribute(DESIGN_LANGUAGE_BODY_ATTRIBUTE);
  });

  it('renders nothing without the design language', () => {
    render(<ChartPeakMarker left={10} top={20} testId="peak" />);
    expect(screen.queryByTestId('peak')).toBeNull();
  });

  it('is read by its word, the dot hidden, placed on the point', () => {
    document.body.setAttribute(DESIGN_LANGUAGE_BODY_ATTRIBUTE, '');
    render(<ChartPeakMarker left={10} top={20} testId="peak" />);
    const peak = screen.getByTestId('peak');
    expect(peak).toHaveTextContent('Best result');
    expect(peak.querySelector('i')).toHaveAttribute('aria-hidden', 'true');
    expect(peak).toHaveStyle({ left: '10px', top: '20px' });
  });
});

describe('useChartPeakApexAnnotations', () => {
  afterEach(() => {
    document.body.removeAttribute(DESIGN_LANGUAGE_BODY_ATTRIBUTE);
  });

  it('gives no annotation without the design language', () => {
    const { result } = renderHook(() => useChartPeakApexAnnotations(SERIES));
    expect(result.current).toBeUndefined();
  });

  it('annotates the peak with the marker under the design language', () => {
    document.body.setAttribute(DESIGN_LANGUAGE_BODY_ATTRIBUTE, '');
    const { result } = renderHook(() => useChartPeakApexAnnotations(SERIES, 'rankOne'));
    const point = result.current?.points?.[0];
    expect(point).toMatchObject({ x: 2, y: 9, marker: { size: 0 } });
    expect(point?.customSVG?.SVG).toContain('Rank 1');
  });

  it("aligns the pill with the dot's outer edge near the chart's ends", () => {
    expect(getChartPeakMarkerAlignment(50, 0, 100)).toBe('center');
    expect(getChartPeakMarkerAlignment(100, 0, 100)).toBe('end');
    expect(getChartPeakMarkerAlignment(90, 0, 100)).toBe('end');
    expect(getChartPeakMarkerAlignment(0, 0, 100)).toBe('start');
    expect(getChartPeakMarkerAlignment(5, 5, 5)).toBe('center');
    expect(buildChartPeakApexMarkerSvg('Best result', 'end')).toContain('x="-195"');
    expect(buildChartPeakApexMarkerSvg('Best result', 'start')).toContain('x="-5"');
    expect(buildChartPeakApexMarkerSvg('Best result')).toContain('x="-100"');
  });

  it("escapes the label in the marker's HTML", () => {
    expect(buildChartPeakApexMarkerSvg('<b>"A" & B</b>')).toContain('&lt;b&gt;&quot;A&quot; &amp; B&lt;/b&gt;');
  });
});
