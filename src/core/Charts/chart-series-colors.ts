import './Charts.scss';
import { resolveCssVariable } from '@helpers/resolve-css-variables';

const seriesColor = /^(--sc-charts-(?:0[123](?:-rgb|-op10|-op50)?|0[4-9]|1[01]))$/;
const seriesColorVar = /^var\(\s*(--sc-charts-(?:0[123](?:-rgb|-op10|-op50)?|0[4-9]|1[01]))\s*\)$/;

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
  const value = style.getPropertyValue(paletteToken(token)).trim() || resolveCssVariable(token);
  if (!/\blight-dark\(/i.test(value)) return value;

  // A custom property preserves light-dark() as text. Resolve it in the document's scheme before ApexCharts
  // parses the color. An opaque hex color lets ApexCharts apply its own fill opacity.
  const swatch = document.createElement('span');
  swatch.hidden = true;
  swatch.style.color = value;
  if (!swatch.style.color) return value;
  document.body.appendChild(swatch);
  const resolved = window.getComputedStyle(swatch).color;
  swatch.remove();
  const channels = /^rgb\((\d+), (\d+), (\d+)\)$/.exec(resolved);
  return channels ? '#' + channels.slice(1).map((channel) => Number(channel).toString(16).padStart(2, '0')).join('') : resolved;
};
