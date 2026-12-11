import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, test, vi } from 'vitest';
import {
  BUSINESS_LOGO_ASPECT_RATIO_ADJUSTMENTS,
  BUSINESS_LOGO_PAD_BACKGROUND_TRANSPARENT,
  BUSINESS_LOGO_PAD_BACKGROUND_WHITE,
  BusinessLogoSquareTransformation,
} from './business-logo-square-transformation';
import { BUSINESS_LOGO_SQUARE_SIZE, renderBusinessLogoSquareAsDataUrl } from './render-business-logo-square';

const PREVIEW_IMAGE_SRC = 'https://example.test/app/api/client/common/mediaManager/preview/token?size=LARGE';

/** The `drawImage` call the renderer made, in the argument order the wide (9-arg) overload uses. */
type RecordedDrawImageCall = number[];

interface CanvasRecording {
  drawImageCalls: RecordedDrawImageCall[];
  filledRects: number[][];
  fillStyles: string[];
  exportedMimeTypes: string[];
}

/**
 * jsdom implements no 2D context, so the canvas is stubbed and the GEOMETRY is what gets asserted — which is
 * the whole of this module's logic anyway. Asserting pixels would need a real rasterizer and would test the
 * browser, not us.
 */
const recordCanvasCalls = (): CanvasRecording => {
  const recording: CanvasRecording = {
    drawImageCalls: [],
    filledRects: [],
    fillStyles: [],
    exportedMimeTypes: [],
  };

  const canvasContext = {
    set fillStyle(value: string) {
      recording.fillStyles.push(value);
    },
    fillRect: (...args: number[]) => {
      recording.filledRects.push(args);
    },
    drawImage: (_image: unknown, ...args: number[]) => {
      recording.drawImageCalls.push(args);
    },
  };

  vi.spyOn(document, 'createElement').mockImplementation((tagName: string) => {
    if (tagName !== 'canvas') {
      return (document.createElement as any).wrappedMethod.call(document, tagName);
    }
    return {
      width: 0,
      height: 0,
      getContext: () => canvasContext,
      toDataURL: (mimeType: string) => {
        recording.exportedMimeTypes.push(mimeType);
        return `data:${mimeType};base64,STUB`;
      },
    } as unknown as HTMLElement;
  });

  return recording;
};

/**
 * `new Image()` never loads in jsdom, so the constructor is stubbed to resolve immediately at the given
 * natural size — the one input every geometry decision here is derived from.
 */
const stubLoadedImageSize = (naturalWidth: number, naturalHeight: number): void => {
  vi.stubGlobal(
    'Image',
    class {
      crossOrigin = '';
      naturalWidth = naturalWidth;
      naturalHeight = naturalHeight;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_value: string) {
        // Resolve on the next tick so the renderer's promise handler is already attached.
        setTimeout(() => this.onload?.(), 0);
      }
    },
  );
};

const padding = (overrides: Partial<BusinessLogoSquareTransformation> = {}): BusinessLogoSquareTransformation => ({
  aspectRatioAdjustment: BUSINESS_LOGO_ASPECT_RATIO_ADJUSTMENTS.padShorterSide,
  padBackgroundColor: BUSINESS_LOGO_PAD_BACKGROUND_WHITE,
  padPercent: 0,
  ...overrides,
});

const cropping = (overrides: Partial<BusinessLogoSquareTransformation> = {}): BusinessLogoSquareTransformation => ({
  aspectRatioAdjustment: BUSINESS_LOGO_ASPECT_RATIO_ADJUSTMENTS.cropLongerSide,
  padBackgroundColor: BUSINESS_LOGO_PAD_BACKGROUND_WHITE,
  padPercent: 0,
  cropRectangle: { x: 600, y: 0, width: 400, height: 400 },
  ...overrides,
});

describe('renderBusinessLogoSquareAsDataUrl', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  test('pads a wide wordmark to full width, centred vertically, losing none of it', async () => {
    const recording = recordCanvasCalls();
    stubLoadedImageSize(1600, 400);

    await renderBusinessLogoSquareAsDataUrl(PREVIEW_IMAGE_SRC, padding());

    // 1600x400 contained in 720x720 → 720x180, centred: y = (720 - 180) / 2 = 270.
    expect(recording.drawImageCalls).toEqual([[0, 270, 720, 180]]);
    expect(recording.filledRects).toEqual([[0, 0, BUSINESS_LOGO_SQUARE_SIZE, BUSINESS_LOGO_SQUARE_SIZE]]);
    expect(recording.fillStyles).toEqual([BUSINESS_LOGO_PAD_BACKGROUND_WHITE]);
  });

  test('pads a tall logo on the left and right instead', async () => {
    const recording = recordCanvasCalls();
    stubLoadedImageSize(400, 1600);

    await renderBusinessLogoSquareAsDataUrl(PREVIEW_IMAGE_SRC, padding());

    expect(recording.drawImageCalls).toEqual([[270, 0, 180, 720]]);
  });

  test('padPercent insets the drawn logo on every side, as a share of the square', async () => {
    const recording = recordCanvasCalls();
    stubLoadedImageSize(800, 800);

    await renderBusinessLogoSquareAsDataUrl(PREVIEW_IMAGE_SRC, padding({ padPercent: 10 }));

    // 10% of 720 = 72px per side → a 576px box; a square source fills it and is centred at 72,72.
    expect(recording.drawImageCalls).toEqual([[72, 72, 576, 576]]);
  });

  test('a transparent pad paints no background and exports PNG so the alpha survives', async () => {
    const recording = recordCanvasCalls();
    stubLoadedImageSize(1600, 400);

    await renderBusinessLogoSquareAsDataUrl(
      PREVIEW_IMAGE_SRC,
      padding({ padBackgroundColor: BUSINESS_LOGO_PAD_BACKGROUND_TRANSPARENT }),
    );

    expect(recording.filledRects).toEqual([]);
    expect(recording.exportedMimeTypes).toEqual(['image/png']);
  });

  test("an opaque pad exports JPEG, which is what clears the logo scope's 10 KB minimum", async () => {
    const recording = recordCanvasCalls();
    stubLoadedImageSize(1600, 400);

    await renderBusinessLogoSquareAsDataUrl(PREVIEW_IMAGE_SRC, padding());

    expect(recording.exportedMimeTypes).toEqual(['image/jpeg']);
  });

  test('cropping blows the chosen rectangle up to fill the whole square', async () => {
    const recording = recordCanvasCalls();
    stubLoadedImageSize(1600, 400);

    await renderBusinessLogoSquareAsDataUrl(PREVIEW_IMAGE_SRC, cropping());

    expect(recording.drawImageCalls).toEqual([[600, 0, 400, 400, 0, 0, 720, 720]]);
  });

  test('cropping paints WHITE behind the logo, so a transparent source does not come out black', async () => {
    const recording = recordCanvasCalls();
    stubLoadedImageSize(1600, 400);

    // A transparent PNG logo cropped to fill: the crop mode exports JPEG, which has no alpha channel, so
    // every pixel the logo does not cover would composite onto BLACK without this backdrop. The pad colour
    // is Transparent here precisely because cropping must ignore it rather than honour it.
    await renderBusinessLogoSquareAsDataUrl(
      PREVIEW_IMAGE_SRC,
      cropping({ padBackgroundColor: BUSINESS_LOGO_PAD_BACKGROUND_TRANSPARENT }),
    );

    expect(recording.filledRects).toEqual([[0, 0, BUSINESS_LOGO_SQUARE_SIZE, BUSINESS_LOGO_SQUARE_SIZE]]);
    expect(recording.fillStyles).toEqual([BUSINESS_LOGO_PAD_BACKGROUND_WHITE]);
    expect(recording.exportedMimeTypes).toEqual(['image/jpeg']);
  });

  test('REJECTS a crop without a rectangle rather than falling back to a centre crop', async () => {
    recordCanvasCalls();
    stubLoadedImageSize(1600, 400);

    await expect(
      renderBusinessLogoSquareAsDataUrl(PREVIEW_IMAGE_SRC, cropping({ cropRectangle: undefined })),
    ).rejects.toThrow('The crop rectangle is missing');
  });

  test('a crop rectangle running past the source edge is clamped instead of drawing blank', async () => {
    const recording = recordCanvasCalls();
    stubLoadedImageSize(1000, 1000);

    await renderBusinessLogoSquareAsDataUrl(
      PREVIEW_IMAGE_SRC,
      cropping({ cropRectangle: { x: 900, y: 900, width: 400, height: 400 } }),
    );

    expect(recording.drawImageCalls).toEqual([[900, 900, 100, 100, 0, 0, 720, 720]]);
  });

  test('REJECTS a source that reports no pixel size rather than drawing it blurry', async () => {
    recordCanvasCalls();
    // What an unrasterized SVG looks like to the canvas — the failure the LARGE rendition exists to prevent.
    stubLoadedImageSize(0, 0);

    await expect(renderBusinessLogoSquareAsDataUrl(PREVIEW_IMAGE_SRC, padding())).rejects.toThrow(
      'The image has no pixel size',
    );
  });
});
