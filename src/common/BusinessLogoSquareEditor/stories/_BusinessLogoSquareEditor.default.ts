import { StoryObj } from '@storybook/react';
import { BusinessLogoSquareEditor } from '../BusinessLogoSquareEditor';

export type Story = StoryObj<typeof BusinessLogoSquareEditor>;

/**
 * A stand-in logo as an inline SVG, so a story needs no network and no Manager preview token. The colours
 * are the mock image's OWN pixels — the bytes a customer uploaded — not app chrome, which is why they are
 * literals here and CSS custom properties everywhere else.
 */
const logoDataUri = (widthInPixels: number, heightInPixels: number, labelText: string): string => {
  const fontSizeInPixels = Math.round(Math.min(widthInPixels / (labelText.length * 0.7), heightInPixels * 0.5));

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${widthInPixels}" height="${heightInPixels}" viewBox="0 0 ${widthInPixels} ${heightInPixels}">` +
      `<rect width="100%" height="100%" fill="#0f172a"/>` +
      `<text x="50%" y="50%" fill="#f8fafc" font-family="Helvetica, Arial, sans-serif" font-size="${fontSizeInPixels}" font-weight="700" letter-spacing="${Math.round(fontSizeInPixels / 12)}" text-anchor="middle" dominant-baseline="central">${labelText}</text>` +
      `</svg>`,
  )}`;
};

/** 16:9 — the shape the logo generator offers and the centre crop mutilates. */
export const wideWordmarkSource = {
  previewImageSrc: logoDataUri(1600, 900, 'NORDLICHT BAKERY'),
  sourceWidth: 1600,
  sourceHeight: 900,
  sourceMimeType: 'image/png',
};

/** Already 1:1: it still opens on the whole logo, inset — and it is offered no square regeneration. */
export const squareSource = {
  previewImageSrc: logoDataUri(800, 800, 'NB'),
  sourceWidth: 800,
  sourceHeight: 800,
  sourceMimeType: 'image/png',
};

/** Taller than wide — the bars land left and right instead of top and bottom. */
export const tallSource = {
  previewImageSrc: logoDataUri(400, 1600, 'NORDLICHT'),
  sourceWidth: 400,
  sourceHeight: 1600,
  sourceMimeType: 'image/jpeg',
};

/** A vector reports no pixel dimensions, so it counts as not-square and gets the regeneration offer. */
export const vectorSource = {
  previewImageSrc: logoDataUri(1200, 400, 'NORDLICHT'),
  sourceWidth: null,
  sourceHeight: null,
  sourceMimeType: 'image/svg+xml',
};
