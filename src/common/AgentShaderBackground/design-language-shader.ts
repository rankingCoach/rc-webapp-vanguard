import { useIsDarkColorScheme } from '@helpers/is-design-language';
import { useMemo } from 'react';
import { P_ADO_MODE, ShaderParams } from './agentShader';

/** The theme's cloud colours (app/design/client-area/partner-themes/theme-values.json), read from the page. */
export type CloudColors = {
  base: number[] | null;
  brand: number[] | null;
  ado: number[] | null;
  accent: number[] | null;
};

const HEX_COLOR = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const RGB_COLOR = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:\s*[,/]\s*([\d.]+)%?)?/i;

/**
 * `#f5fbfe`, `#fff` or `rgb(245, 251, 254)` as `[r, g, b]`; anything else (a mix, a name, empty) as null. A fully
 * transparent colour (`transparent`, or `rgba(0, 0, 0, 0)` as the compiled theme writes it) is null too: the theme
 * switches that blob off (RC's own cloud keeps only one blob).
 */
export const parseCssColor = (value: string): number[] | null => {
  const color = value.trim();
  const hexMatch = HEX_COLOR.exec(color);
  if (hexMatch) {
    const hex = hexMatch[1].length === 3 ? [...hexMatch[1]].map((digit) => digit + digit).join('') : hexMatch[1];
    return [0, 2, 4].map((offset) => Number.parseInt(hex.slice(offset, offset + 2), 16));
  }
  const rgbMatch = RGB_COLOR.exec(color);
  if (rgbMatch) {
    if (rgbMatch[4] !== undefined && Number(rgbMatch[4]) === 0) {
      return null;
    }
    return [Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3])];
  }
  return null;
};

/** The `--cloud-*` values the theme sets on the page (computed on `<body>`, where the theme and RC define them). */
export const readCloudColors = (): CloudColors => {
  const bodyStyle = getComputedStyle(document.body);
  const read = (name: string) => parseCssColor(bodyStyle.getPropertyValue(name));
  return {
    base: read('--cloud-base'),
    brand: read('--cloud-brand'),
    ado: read('--cloud-ado'),
    accent: read('--cloud-accent'),
  };
};

/**
 * The light cloud of Ado mode: `P_ADO_MODE`'s motion with the theme's cloud colours — the ground in
 * `--cloud-base` and three soft blobs in `--cloud-brand`, `--cloud-ado` and `--cloud-accent`, the colours the no-WebGL
 * fallback paints (src/styles/design-language-global.scss). A colour the theme does not give keeps today's value.
 */
export const buildDesignLanguageShaderParams = (cloudColors: CloudColors): ShaderParams => ({
  ...P_ADO_MODE,
  bg: cloudColors.base ?? P_ADO_MODE.bg,
  col1: cloudColors.brand ?? P_ADO_MODE.col1,
  col2: cloudColors.ado ?? P_ADO_MODE.col2,
  col3: cloudColors.accent ?? P_ADO_MODE.col3,
  active2: cloudColors.ado !== null || P_ADO_MODE.active2,
  active3: cloudColors.accent !== null || P_ADO_MODE.active3,
});

/**
 * The preset of Ado mode's shader canvases (the app background and the agent chat's backdrop): the light cloud in the
 * theme's colours, in every look. It is read again when the page switches between light and dark.
 */
export const useAdoModeShaderParams = (): ShaderParams => {
  const darkColorScheme = useIsDarkColorScheme();
  // biome-ignore lint/correctness/useExhaustiveDependencies: the scheme changes the computed theme colours
  return useMemo(
    () => (typeof document === 'undefined' ? P_ADO_MODE : buildDesignLanguageShaderParams(readCloudColors())),
    [darkColorScheme],
  );
};
