/** A point of a chart series in the app's chart format: `[x, y]`, x a timestamp or an index, y null for a gap. */
export type ChartSeriesPoint = [number, number | null];

export interface ChartPeakPoint {
  x: number;
  y: number;
}

/**
 * The one point a chart may annotate with the accent (knowledge/reference/design-language-accent.md, plan §8.5 A3):
 * the highest value of the shown period. The latest point wins a tie (the newest record). No peak, so no mark, when
 * the series has fewer than two values, when its best value is 0 or below, or when every value is the same (a flat
 * line has no moment).
 */
export const findChartPeakPoint = (points: ReadonlyArray<ChartSeriesPoint>): ChartPeakPoint | null => {
  const valuedPoints = points.filter((point): point is [number, number] => typeof point[1] === 'number');
  if (valuedPoints.length < 2) {
    return null;
  }

  let peakPoint = valuedPoints[0];
  let lowestValue = valuedPoints[0][1];
  for (const point of valuedPoints) {
    if (point[1] >= peakPoint[1]) {
      peakPoint = point;
    }
    lowestValue = Math.min(lowestValue, point[1]);
  }

  if (peakPoint[1] <= 0 || peakPoint[1] === lowestValue) {
    return null;
  }

  return { x: peakPoint[0], y: peakPoint[1] };
};
