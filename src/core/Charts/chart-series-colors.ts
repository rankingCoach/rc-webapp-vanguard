import './Charts.scss';
import { resolveCssVariable } from '@helpers/resolve-css-variables';

const seriesColor = /^(--sc-charts-0[123](?:-rgb|-op10|-op50)?)$/;
const seriesColorVar = /^var\(\s*(--sc-charts-0[123](?:-rgb|-op10|-op50)?)\s*\)$/;

const seriesToken = (color: string) => (seriesColor.exec(color) ?? seriesColorVar.exec(color))?.[1];
const paletteToken = (token: string) => token.replace(/^--sc-charts-/, '--vanguard-chart-');

/** Keep the themed token first, including overrides scoped to the chart or legend. */
export const withChartSeriesFallback = (color: string): string => {
  const token = seriesToken(color);
  return token ? `var(${token}, var(${paletteToken(token)}))` : color;
};

/** BarChart needs plain colors for ApexCharts to apply the fill opacity. */
export const resolveChartSeriesColor = (color: string): string => {
  const token = seriesToken(color);
  if (!token || typeof document === 'undefined') return resolveCssVariable(color);
  const style = window.getComputedStyle(document.body);
  return style.getPropertyValue(paletteToken(token)).trim() || resolveCssVariable(token);
};
