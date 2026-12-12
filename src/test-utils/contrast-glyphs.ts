import { type ContrastOptions, readContrast } from './contrast';

export type GlyphAwareReading = { ratio: number; method: 'dom' | 'glyph' };

export const readContrastOrGlyphs = async (element: Element, options: ContrastOptions = {}): Promise<GlyphAwareReading> => ({
  ratio: readContrast(element, options).ratio,
  method: 'dom',
});
