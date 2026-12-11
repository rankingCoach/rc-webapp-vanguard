import type { MediaImageSize } from '@helpers/media-image-src';
import {
  BUSINESS_LOGO_ASPECT_RATIO_ADJUSTMENTS,
  BUSINESS_LOGO_PAD_BACKGROUND_TRANSPARENT,
  BUSINESS_LOGO_PAD_BACKGROUND_WHITE,
  BusinessLogoCropRectangle,
  BusinessLogoSquareTransformation,
  clampBusinessLogoPadPercent,
  isSameBusinessLogoPadBackgroundColor,
} from './business-logo-square-transformation';

/**
 * The side length of the rendered square, in pixels. It is the MAXIMUM the business logo may have
 * (`app/config/app/Validation/mediaItems.php` → `sizes.logo.width.max`); rendering straight at the ceiling
 * means the server never has to resample what the customer approved.
 */
export const BUSINESS_LOGO_SQUARE_SIZE = 720;

/**
 * The rendition the canvas reads from. NOT `ORIGINAL`: that size omits `thumbnail_size` on the Manager
 * request (`MediaManagerService::fetchImageBinary()`), so an SVG logo would arrive as raw SVG and the browser
 * would rasterize it at its default 300x150 before this upscaled it to 720. Asking for a thumbnail size makes
 * the MANAGER rasterize, at 1024px — above the 720 output, so there is headroom left over.
 */
export const BUSINESS_LOGO_SOURCE_SIZE: MediaImageSize = 'LARGE';

/**
 * JPEG quality for the opaque case. High enough that a logo's edges stay crisp, and high enough that a mostly
 * flat square still clears the 10 KB MINIMUM the logo scope enforces (`sizes.logo.fileSize.min`) — PNG stores
 * the same flat square in a fraction of that and would land under it.
 */
const OPAQUE_LOGO_JPEG_QUALITY = 0.92;

/**
 * What fills the square behind a CROPPED logo. Cropping offers no background choice (the crop covers the whole
 * square), but a logo with an alpha channel leaves real transparent pixels behind — and a JPEG has no alpha, so
 * whatever is not painted composites onto BLACK. White is the backdrop every directory shows a logo against.
 */
const CROPPED_LOGO_BACKDROP_COLOR = BUSINESS_LOGO_PAD_BACKGROUND_WHITE;

/**
 * Whether the URL is served by the very origin the app runs on. Same-origin bytes taint no canvas, so the
 * anonymous cross-origin request — which is a SEPARATE cache entry from the plain `<img>` load the stage and the
 * preview tiles already made — is only worth making when the source really is on another origin.
 */
const isSameOriginImageSrc = (imageSrc: string): boolean => {
  try {
    return new URL(imageSrc, window.location.href).origin === window.location.origin;
  } catch {
    // A `data:` URL (the stories' inline SVG) has no origin to compare and taints nothing either.
    return true;
  }
};

/**
 * Load the image so the canvas it is drawn into stays readable.
 *
 * In the embedded app the preview URL is same-origin (`apiConfig.apiBase` is `""` — `api-config.ts`), so nothing
 * cross-origin is involved and the browser reuses the bytes the stage already fetched. Only a genuinely
 * cross-origin URL — a standalone `npm run watch` pointed at a dev workspace — needs the anonymous request, and
 * that one depends on the preview endpoint answering `Access-Control-Allow-Origin`: unverified, and if the header
 * is missing the load fails here rather than producing a tainted canvas.
 */
const loadImageForCanvas = (imageSrc: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const image = new Image();
    if (!isSameOriginImageSrc(imageSrc)) {
      image.crossOrigin = 'anonymous';
    }
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('The image could not be loaded'));
    image.src = imageSrc;
  });

/** The source's own pixel size — the one input every geometry decision below is derived from. */
interface SourcePixelSize {
  width: number;
  height: number;
}

/**
 * The source's pixel size, or an error. Deliberately NOT defaulting to the square on an unknown size: a source
 * that reports no dimensions is a vector the Manager did not rasterize, and drawing it anyway produces a
 * plausible-looking blurry logo that no error surfaces and nobody notices until it is live on Google.
 */
const readSourcePixelSize = (image: HTMLImageElement): SourcePixelSize => {
  if (!image.naturalWidth || !image.naturalHeight) {
    throw new Error('The image has no pixel size and cannot be turned into a logo');
  }
  return { width: image.naturalWidth, height: image.naturalHeight };
};

/** Paint the whole square in one colour, before the logo goes on top of it. */
const paintSquareBackground = (canvasContext: CanvasRenderingContext2D, backgroundColor: string): void => {
  canvasContext.fillStyle = backgroundColor;
  canvasContext.fillRect(0, 0, BUSINESS_LOGO_SQUARE_SIZE, BUSINESS_LOGO_SQUARE_SIZE);
};

/**
 * Draw the whole logo inside the square, centred, leaving the background colour visible on the two short sides.
 * Mirrors what the editor's stage shows: an `object-fit: contain` image inside a square whose CSS `padding` is
 * `padPercent`% — and CSS resolves a percentage padding against the WIDTH on all four sides, so the inset is
 * uniform here too.
 */
const drawContainedLogo = (
  canvasContext: CanvasRenderingContext2D,
  image: HTMLImageElement,
  sourcePixelSize: SourcePixelSize,
  padPercent: number,
): void => {
  const { width: sourceWidth, height: sourceHeight } = sourcePixelSize;
  const insetInPixels = (BUSINESS_LOGO_SQUARE_SIZE * clampBusinessLogoPadPercent(padPercent)) / 100;
  const availableSize = Math.max(1, BUSINESS_LOGO_SQUARE_SIZE - 2 * insetInPixels);

  const containScale = Math.min(availableSize / sourceWidth, availableSize / sourceHeight);
  const drawnWidth = Math.max(1, Math.round(sourceWidth * containScale));
  const drawnHeight = Math.max(1, Math.round(sourceHeight * containScale));

  canvasContext.drawImage(
    image,
    Math.round((BUSINESS_LOGO_SQUARE_SIZE - drawnWidth) / 2),
    Math.round((BUSINESS_LOGO_SQUARE_SIZE - drawnHeight) / 2),
    drawnWidth,
    drawnHeight,
  );
};

/**
 * Blow the chosen rectangle up to fill the whole square. The rectangle came from `cropper.getData(true)`,
 * which reports in the natural pixels of the very image loaded here, so it is used as the source rect
 * unchanged — clamped only so an off-by-a-pixel rectangle yields the nearest valid crop instead of a blank
 * canvas.
 */
const drawCroppedLogo = (
  canvasContext: CanvasRenderingContext2D,
  image: HTMLImageElement,
  sourcePixelSize: SourcePixelSize,
  cropRectangle: BusinessLogoCropRectangle,
): void => {
  const { width: sourceWidth, height: sourceHeight } = sourcePixelSize;

  const cropX = Math.max(0, Math.min(sourceWidth - 1, Math.round(cropRectangle.x)));
  const cropY = Math.max(0, Math.min(sourceHeight - 1, Math.round(cropRectangle.y)));
  const cropWidth = Math.max(1, Math.min(sourceWidth - cropX, Math.round(cropRectangle.width)));
  const cropHeight = Math.max(1, Math.min(sourceHeight - cropY, Math.round(cropRectangle.height)));

  canvasContext.drawImage(
    image,
    cropX,
    cropY,
    cropWidth,
    cropHeight,
    0,
    0,
    BUSINESS_LOGO_SQUARE_SIZE,
    BUSINESS_LOGO_SQUARE_SIZE,
  );
};

/**
 * Turn a Media Manager image plus the customer's choice into the exact square that becomes the business logo,
 * as a `data:` URL ready for the media-items endpoint (which strips the prefix itself — see
 * `PhotoUtils::getEncodedImageString()`).
 *
 * The square is produced HERE rather than from geometry on the server, so what the customer approved on the
 * stage is byte-for-byte what gets uploaded and there is no second renderer to keep in step with the first.
 *
 * The square is painted BEFORE the logo goes on it, in both modes: whenever the export is a JPEG (which has no
 * alpha channel), any pixel the logo does not cover would otherwise composite onto black — the padding bars in
 * pad mode, and the transparent parts of a logo with an alpha channel in crop mode.
 *
 * @throws Error when the image cannot be loaded, reports no pixel size, or the browser gives no 2D context.
 */
export const renderBusinessLogoSquareAsDataUrl = async (
  previewImageSrc: string,
  transformation: BusinessLogoSquareTransformation,
): Promise<string> => {
  const image = await loadImageForCanvas(previewImageSrc);
  // Read before anything is drawn, so an unrasterized vector fails loudly instead of half-rendering.
  const sourcePixelSize = readSourcePixelSize(image);

  const isPaddingShorterSide =
    transformation.aspectRatioAdjustment === BUSINESS_LOGO_ASPECT_RATIO_ADJUSTMENTS.padShorterSide;
  const cropRectangle = transformation.cropRectangle;
  if (!isPaddingShorterSide && !cropRectangle) {
    throw new Error('The crop rectangle is missing');
  }

  const canvas = document.createElement('canvas');
  canvas.width = BUSINESS_LOGO_SQUARE_SIZE;
  canvas.height = BUSINESS_LOGO_SQUARE_SIZE;
  const canvasContext = canvas.getContext('2d');
  if (!canvasContext) {
    throw new Error('The image could not be prepared');
  }

  const wantsTransparentBackground =
    isPaddingShorterSide &&
    isSameBusinessLogoPadBackgroundColor(transformation.padBackgroundColor, BUSINESS_LOGO_PAD_BACKGROUND_TRANSPARENT);

  if (!wantsTransparentBackground) {
    paintSquareBackground(
      canvasContext,
      isPaddingShorterSide ? transformation.padBackgroundColor : CROPPED_LOGO_BACKDROP_COLOR,
    );
  }

  if (isPaddingShorterSide || !cropRectangle) {
    drawContainedLogo(canvasContext, image, sourcePixelSize, transformation.padPercent);
  } else {
    drawCroppedLogo(canvasContext, image, sourcePixelSize, cropRectangle);
  }

  // PNG only where transparency has to survive; JPEG everywhere else, because a flat padded square in PNG
  // comes out under the logo scope's 10 KB minimum and the directories reject it on file size.
  return wantsTransparentBackground
    ? canvas.toDataURL('image/png')
    : canvas.toDataURL('image/jpeg', OPAQUE_LOGO_JPEG_QUALITY);
};
