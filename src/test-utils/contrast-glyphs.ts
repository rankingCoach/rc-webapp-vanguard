import { ContrastLayerError, type ContrastOptions, type ContrastReading, readContrast } from './contrast';
import { renderedGlyphContrast } from './storybook-glyph-paint';

export type GlyphAwareReading =
  | (ContrastReading & { method: 'dom' })
  | { ratio: number; method: 'glyph'; reason: string };

/**
 * readContrast where the DOM chain gives a verdict; where paint outside the chain sits behind or over the text
 * (ContrastLayerError: a pseudo-element backing, a positioned layer, a portal backdrop), the ratio of the rendered
 * glyphs against the same pixels with the text paint suppressed (storybook-glyph-paint). Browser runs only.
 */
export const readContrastOrGlyphs = async (
  element: Element,
  options: ContrastOptions = {},
): Promise<GlyphAwareReading> => {
  try {
    return { ...readContrast(element, options), method: 'dom' };
  } catch (error) {
    if (!(error instanceof ContrastLayerError) || !(element instanceof HTMLElement)) throw error;
    return { ratio: await renderedGlyphContrast(element), method: 'glyph', reason: error.message };
  }
};
