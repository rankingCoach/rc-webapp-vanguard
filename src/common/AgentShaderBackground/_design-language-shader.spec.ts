import { DESIGN_LANGUAGE_BODY_ATTRIBUTE } from '@helpers/is-design-language';
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { P_ADO_MODE } from './agentShader';
import {
  buildDesignLanguageShaderParams,
  parseCssColor,
  readCloudColors,
  useAdoModeShaderParams,
} from './design-language-shader';

const CLOUD_VARIABLES = ['--cloud-base', '--cloud-brand', '--cloud-ado', '--cloud-accent'];

const setThemeCloud = (base: string, brand: string, ado: string, accent: string) => {
  document.body.style.setProperty('--cloud-base', base);
  document.body.style.setProperty('--cloud-brand', brand);
  document.body.style.setProperty('--cloud-ado', ado);
  document.body.style.setProperty('--cloud-accent', accent);
};

describe('parseCssColor', () => {
  it('reads long and short hex and rgb()', () => {
    expect(parseCssColor(' #f5fbfe ')).toEqual([245, 251, 254]);
    expect(parseCssColor('#fff')).toEqual([255, 255, 255]);
    expect(parseCssColor('rgb(224, 246, 255)')).toEqual([224, 246, 255]);
    expect(parseCssColor('rgba(1 2 3 / 50%)')).toEqual([1, 2, 3]);
  });

  it('gives null for what the shader cannot take', () => {
    expect(parseCssColor('')).toBeNull();
    expect(parseCssColor('color-mix(in srgb, red, blue)')).toBeNull();
    expect(parseCssColor('teal')).toBeNull();
  });

  it('gives null for a fully transparent colour, so the theme can switch a blob off', () => {
    expect(parseCssColor('transparent')).toBeNull();
    expect(parseCssColor('rgba(0, 0, 0, 0)')).toBeNull();
    expect(parseCssColor('rgb(0 0 0 / 0%)')).toBeNull();
  });
});

describe('buildDesignLanguageShaderParams', () => {
  it("paints P_ADO_MODE's motion in the theme's cloud colours, with all three blobs", () => {
    const params = buildDesignLanguageShaderParams({
      base: [245, 251, 254],
      brand: [224, 246, 255],
      ado: [228, 247, 255],
      accent: [246, 240, 255],
    });
    expect(params).toMatchObject({
      bg: [245, 251, 254],
      col1: [224, 246, 255],
      col2: [228, 247, 255],
      col3: [246, 240, 255],
      active2: true,
      active3: true,
    });
    expect(params.speed).toBe(P_ADO_MODE.speed);
    expect(params.blur).toBe(P_ADO_MODE.blur);
  });

  it("is exactly P_ADO_MODE with RC's cloud (one pale blue blob, the others transparent)", () => {
    const rcCloud = {
      base: parseCssColor('#f5fcff'),
      brand: parseCssColor('#f0faff'),
      ado: parseCssColor('rgba(0, 0, 0, 0)'),
      accent: parseCssColor('rgba(0, 0, 0, 0)'),
    };
    expect(buildDesignLanguageShaderParams(rcCloud)).toEqual(P_ADO_MODE);
  });

  it("keeps today's preset where the theme gives no colour", () => {
    expect(buildDesignLanguageShaderParams({ base: null, brand: null, ado: null, accent: null })).toEqual(P_ADO_MODE);
  });
});

describe('useAdoModeShaderParams', () => {
  afterEach(() => {
    document.body.removeAttribute(DESIGN_LANGUAGE_BODY_ATTRIBUTE);
    for (const name of CLOUD_VARIABLES) {
      document.body.style.removeProperty(name);
    }
  });

  it("is today's P_ADO_MODE without the design language", () => {
    setThemeCloud('#f5fbfe', '#e0f6ff', '#e4f7ff', '#f6f0ff');
    expect(renderHook(() => useAdoModeShaderParams()).result.current).toBe(P_ADO_MODE);
  });

  it('is the light cloud under the design language, and back to P_ADO_MODE when it switches off', async () => {
    setThemeCloud('#f5fbfe', '#e0f6ff', '#e4f7ff', '#f6f0ff');
    expect(readCloudColors().brand).toEqual([224, 246, 255]);
    document.body.setAttribute(DESIGN_LANGUAGE_BODY_ATTRIBUTE, '');
    const { result } = renderHook(() => useAdoModeShaderParams());
    expect(result.current.bg).toEqual([245, 251, 254]);
    expect(result.current.col3).toEqual([246, 240, 255]);

    await act(async () => {
      document.body.removeAttribute(DESIGN_LANGUAGE_BODY_ATTRIBUTE);
      await Promise.resolve();
    });
    expect(result.current).toBe(P_ADO_MODE);
  });
});
