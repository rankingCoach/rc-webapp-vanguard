import './Charts.scss';
import { resolveCssVariable } from '@helpers/resolve-css-variables';

const seriesColor = /^(--sc-charts-(?:0[123](?:-rgb|-op10|-op50)?|0[4-9]|1[01]))$/;
const seriesColorVar = /^var\(\s*(--sc-charts-(?:0[123](?:-rgb|-op10|-op50)?|0[4-9]|1[01]))\s*\)$/;

const seriesToken = (color: string) => (seriesColor.exec(color) ?? seriesColorVar.exec(color))?.[1];
const paletteToken = (token: string) => token.replace(/^--sc-charts-/, '--vanguard-chart-');
const statusRoles: Partial<Record<string, string>> = {
  '--s400': '--vgk-role-ok-fg',
  '--a2900': '--vgk-role-warn-fg',
  '--e500': '--vgk-role-err-fg',
};
const customProperty = /^(--[\w-]+)$|^var\(\s*(--[\w-]+)\s*\)$/;

/** Keep the themed token first, including overrides scoped to the chart or legend. */
export const withChartSeriesFallback = (color: string): string => {
  const token = seriesToken(color);
  return token ? `var(${token}, var(${paletteToken(token)}))` : color;
};

/** BarChart needs plain colors for ApexCharts to apply the fill opacity. */
export const resolveChartSeriesColor = (color: string): string => {
  if (typeof document === 'undefined') return resolveCssVariable(color);
  if (document.body.dataset.designLanguage === 'default') {
    const matches = customProperty.exec(color);
    const token = matches?.[1] ?? matches?.[2];
    const role = token && statusRoles[token];
    if (role) {
      const resolved = resolveBrowserColor(`var(${token}, var(${role}))`);
      // Apex cannot apply its fill opacity to CSS Color 4 values such as oklch().
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 1;
      const context = canvas.getContext('2d');
      if (!context) return resolved;
      context.fillStyle = resolved;
      context.fillRect(0, 0, 1, 1);
      return hexColor(context.getImageData(0, 0, 1, 1).data.slice(0, 3));
    }
  }

  const token = seriesToken(color);
  if (!token) return resolveCssVariable(color);
  const style = window.getComputedStyle(document.body);
  const value = style.getPropertyValue(paletteToken(token)).trim() || resolveCssVariable(token);
  if (!/\blight-dark\(/i.test(value)) return value;

  // A custom property preserves light-dark() as text. Resolve it in the document's scheme before ApexCharts
  // parses the color. An opaque hex color lets ApexCharts apply its own fill opacity.
  const resolved = resolveBrowserColor(value);
  const channels = /^rgb\((\d+), (\d+), (\d+)\)$/.exec(resolved);
  return channels ? hexColor(channels.slice(1).map(Number)) : resolved;
};

const resolveBrowserColor = (value: string): string => {
  const swatch = document.createElement('span');
  swatch.hidden = true;
  swatch.style.color = value;
  if (!swatch.style.color) return value;
  document.body.appendChild(swatch);
  const resolved = window.getComputedStyle(swatch).color;
  swatch.remove();
  return resolved;
};

const hexColor = (channels: Iterable<number>): string =>
  '#' + Array.from(channels, (channel) => channel.toString(16).padStart(2, '0')).join('');
