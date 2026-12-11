/**
 * The geometry the customer chose in the editor: which of the two outcomes, the pad colour, the inset, and
 * the crop rectangle. It never travels over the wire — `renderBusinessLogoSquareAsDataUrl` turns it into the
 * 720x720 square in the browser, and only those bytes are uploaded. So this is the single contract between
 * the editor's controls, the previews that render the outcome in CSS, and the canvas that produces it.
 */

/**
 * The two ways a source that is not 1:1 is made 1:1. Named after `PhotoUtils::ASPECT_RATIO_ADJUSTMENT_*`
 * because they describe the same two operations, and a union of string literals means a typo is a compile
 * error rather than a silently unhandled branch in the renderer.
 */
export const BUSINESS_LOGO_ASPECT_RATIO_ADJUSTMENTS = {
  /** Bars in the pad colour on the two short sides — every letter of a wordmark survives. */
  padShorterSide: 'padShorterSide',
  /** A 1:1 rectangle taken out of the longer side — fills the square, cuts whatever falls outside it. */
  cropLongerSide: 'cropLongerSide',
} as const;

export type BusinessLogoAspectRatioAdjustment =
  (typeof BUSINESS_LOGO_ASPECT_RATIO_ADJUSTMENTS)[keyof typeof BUSINESS_LOGO_ASPECT_RATIO_ADJUSTMENTS];

/**
 * A rectangle in the ORIGINAL image's own pixel coordinates — exactly what `cropper.getData(true)` returns,
 * and exactly what the canvas renderer passes to `drawImage` as the source rect, so the square it produces is
 * the crop the customer saw.
 */
export interface BusinessLogoCropRectangle {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * The part of the source the cropped square will show, as the cropper currently has it — the rectangle
 * plus the source's own pixel size, which is what turns the rectangle into a ratio a preview can use.
 * Read off the live cropper (never from the `width`/`height` props, which are null for a vector).
 */
export interface BusinessLogoCroppedSourceArea {
  cropRectangle: BusinessLogoCropRectangle;
  sourceWidth: number;
  sourceHeight: number;
}

/**
 * CSS that makes an `<img>` inside a square, `overflow: hidden` box show EXACTLY `croppedSourceArea` —
 * the same pixels the stage is showing, so a preview tile follows the customer's drag and zoom instead
 * of staying on the centre crop it opened with.
 *
 * Every value is a percentage of the box, so the box's pixel size never has to be known: at a scale of
 * `boxSize / cropWidth`, the whole image measures `sourceWidth / cropWidth` boxes across, and the crop's
 * own offset moves it back by `cropX / cropWidth` of a box.
 */
export const buildCroppedSourceAreaImageStyle = (croppedSourceArea: BusinessLogoCroppedSourceArea) => {
  const { cropRectangle, sourceWidth, sourceHeight } = croppedSourceArea;

  return {
    width: `${(sourceWidth / cropRectangle.width) * 100}%`,
    height: `${(sourceHeight / cropRectangle.height) * 100}%`,
    left: `${(-cropRectangle.x / cropRectangle.width) * 100}%`,
    top: `${(-cropRectangle.y / cropRectangle.height) * 100}%`,
  };
};

export interface BusinessLogoSquareTransformation {
  aspectRatioAdjustment: BusinessLogoAspectRatioAdjustment;
  /** Hex colour of the bars. Ignored when cropping. */
  padBackgroundColor: string;
  /** How much of the square stays empty around the logo, in percent. Ignored when cropping. */
  padPercent: number;
  /** Required when cropping, absent when padding. */
  cropRectangle?: BusinessLogoCropRectangle;
}

export const BUSINESS_LOGO_PAD_BACKGROUND_WHITE = '#FFFFFF';
export const BUSINESS_LOGO_PAD_BACKGROUND_BLACK = '#000000';

/**
 * Transparency as an alpha-0 EIGHT-digit hex rather than the word `transparent`: it stays a hex colour, so
 * every place that compares pad colours (the swatch row, the CSS previews, the renderer) needs one
 * comparison and no sentinel string to special-case. The renderer reads it as "paint nothing, export PNG".
 */
export const BUSINESS_LOGO_PAD_BACKGROUND_TRANSPARENT = '#00000000';

/**
 * Whether two pad colours are the same colour. Case-insensitive, because the values travel through a
 * native `<input type="color">` (inside Vanguard's `ColorPicker`), which reports lowercase — a `===`
 * against the uppercase constants then said "different" for the very colour that was selected, and the
 * swatch row rendered with nothing highlighted.
 */
export const isSameBusinessLogoPadBackgroundColor = (
  padBackgroundColor: string,
  otherPadBackgroundColor: string,
): boolean => padBackgroundColor.toLowerCase() === otherPadBackgroundColor.toLowerCase();

/**
 * The inset the editor opens with. Not 0: a logo pushed flush against the edges of the square is the first
 * thing a round profile mask trims, and every directory that frames a logo does so without a margin of its
 * own. A small opening inset is what makes the default result usable as a profile picture — the slider is
 * still there for a customer who wants the logo tighter or looser.
 */
export const DEFAULT_BUSINESS_LOGO_PAD_PERCENT = 5;

/**
 * The inset ceiling. Past a fifth of the square per side the logo is smaller than the bars around it, which
 * reads as a mistake rather than as breathing room — so the slider does not offer more.
 */
export const MAX_BUSINESS_LOGO_PAD_PERCENT = 20;

/**
 * The one place the inset is bounded — used by the previews, by the stage, and by the canvas renderer, so a
 * value out of range can never make one of the three disagree with the other two.
 */
export const clampBusinessLogoPadPercent = (padPercent: number): number =>
  Math.min(Math.max(padPercent, 0), MAX_BUSINESS_LOGO_PAD_PERCENT);

/**
 * How far from 1:1 a source may sit and still count as square. The business logo itself is validated at
 * `aspectRatioTolerance: 0.0` (`app/config/app/Validation/mediaItems.php`), but that is about the OUTPUT;
 * this tolerance only decides whether the editor offers to generate a square version, and a 1000x1002
 * export should not be treated as a wordmark.
 */
export const SQUARE_SOURCE_ASPECT_RATIO_TOLERANCE = 0.02;

/**
 * Whether the source is close enough to 1:1 that neither padding nor cropping changes anything visible.
 * Decides ONE thing: whether the editor shows the "this logo is not square, generate a square version"
 * offer. A vector SVG reports no pixel dimensions (`width`/`height` are null on the Manager model) —
 * unknown is NOT square, so the offer is made for it too.
 */
export const isBusinessLogoSourceSquare = (sourceWidth?: number | null, sourceHeight?: number | null): boolean => {
  if (!sourceWidth || !sourceHeight) {
    return false;
  }
  return Math.abs(sourceWidth / sourceHeight - 1) <= SQUARE_SOURCE_ASPECT_RATIO_TOLERANCE;
};

/**
 * The choice the editor opens on, for every source: keep the whole logo and pad the two short sides. It
 * does not depend on the source's proportions — cropping takes pixels away (a wordmark loses ~44% of its
 * width to a centre crop), and even a source that is already 1:1 wants the opening inset a full-bleed crop
 * cannot give it. Cropping stays one click away for a customer who wants an edge-to-edge square.
 */
export const DEFAULT_BUSINESS_LOGO_ASPECT_RATIO_ADJUSTMENT: BusinessLogoAspectRatioAdjustment =
  BUSINESS_LOGO_ASPECT_RATIO_ADJUSTMENTS.padShorterSide;

/** The formats that can carry an alpha channel — JPEG cannot, so it never gets the Transparent swatch. */
const MIME_TYPES_WITH_ALPHA_CHANNEL = ['image/png', 'image/svg+xml', 'image/webp', 'image/gif'];

/**
 * Whether Transparent is worth offering for this source. Conservative on an unknown MIME type: offering
 * transparency the bytes cannot carry would produce a black or white square nobody asked for.
 */
export const canBusinessLogoSourceBeTransparent = (sourceMimeType?: string | null): boolean =>
  !!sourceMimeType && MIME_TYPES_WITH_ALPHA_CHANNEL.includes(sourceMimeType.toLowerCase());
