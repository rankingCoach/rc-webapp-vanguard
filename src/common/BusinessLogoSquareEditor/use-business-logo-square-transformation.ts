import { RefObject, useRef, useState } from 'react';
import {
  BUSINESS_LOGO_ASPECT_RATIO_ADJUSTMENTS,
  BUSINESS_LOGO_PAD_BACKGROUND_WHITE,
  BusinessLogoAspectRatioAdjustment,
  type BusinessLogoCropRectangle,
  BusinessLogoCroppedSourceArea,
  BusinessLogoSquareTransformation,
  clampBusinessLogoPadPercent,
  DEFAULT_BUSINESS_LOGO_ASPECT_RATIO_ADJUSTMENT,
  DEFAULT_BUSINESS_LOGO_PAD_PERCENT,
} from './business-logo-square-transformation';

/** The zoom slider's floor: 100% = the image exactly covers the square (the centre crop). */
export const MIN_BUSINESS_LOGO_CROP_ZOOM_PERCENT = 100;

/**
 * The zoom ceiling. 300% of cover is deep enough to isolate a symbol out of a wordmark; deeper zooms
 * produce a logo built from a fraction of the source's pixels, which looks sharp on the stage and
 * blurry on Google.
 */
export const MAX_BUSINESS_LOGO_CROP_ZOOM_PERCENT = 300;

/** The part of the cropper image the editor uses to read and update crop geometry. */
export interface BusinessLogoCropperImage extends HTMLImageElement {
  cropper?: {
    getData(round?: boolean): BusinessLogoCropRectangle;
    getImageData(): { width: number; naturalWidth: number; naturalHeight: number };
    getContainerData(): { width: number; height: number };
    zoomTo(ratio: number, pivot: { x: number; y: number }): void;
  };
}

export interface BusinessLogoSquareTransformationState {
  aspectRatioAdjustment: BusinessLogoAspectRatioAdjustment;
  /** Also drops `isCropperReady`, because the cropper unmounts when the choice moves to padding. */
  selectAspectRatioAdjustment: (aspectRatioAdjustment: BusinessLogoAspectRatioAdjustment) => void;
  isPaddingShorterSide: boolean;
  padBackgroundColor: string;
  setPadBackgroundColor: (padBackgroundColor: string) => void;
  padPercent: number;
  setPadPercent: (padPercent: number) => void;
  /** Goes on the `<Cropper>` the stage renders; the confirm handler reads the rectangle off it. */
  cropperImageRef: RefObject<BusinessLogoCropperImage | null>;
  /** The cropper reports its own readiness — before that there is no rectangle to read. */
  markCropperReady: () => void;
  /** True once the mounted cropper has initialised. Padding needs no cropper, so there it stays false. */
  isCropperReady: boolean;
  /** False only while cropping is selected and the cropper has not initialised yet. */
  canReadTransformation: boolean;
  /** 100 = the image exactly covers the square; 300 = zoomed to a third of that view. */
  cropZoomPercent: number;
  /** Drives the cropper to the given zoom (slider → image). No-op before the cropper is ready. */
  setCropZoomPercent: (cropZoomPercent: number) => void;
  /**
   * Goes on the `<Cropper>`'s `zoom` event: records a wheel/pinch zoom into `cropZoomPercent` so the
   * slider follows, and cancels any zoom outside the slider's own range so wheel and slider can never
   * disagree about what is allowed.
   */
  syncCropZoomPercentFromCropperEvent: (event: CustomEvent<{ ratio: number }>) => void;
  /**
   * The part of the source the cropped square currently shows, or null while padding is selected / the
   * cropper has not reported yet. The preview tiles render THIS rather than a centred cover, so they
   * follow every drag and zoom.
   */
  croppedSourceArea: BusinessLogoCroppedSourceArea | null;
  /** Goes on the `<Cropper>`'s `crop` event — it fires on every move, zoom and resize. */
  syncCroppedSourceAreaFromCropper: () => void;
  /** The geometry the canvas renderer takes, or null while the crop rectangle is not readable yet. */
  readTransformation: () => BusinessLogoSquareTransformation | null;
}

/**
 * The editor's whole state, in a hook, separate from the panel component so the stage, the controls and
 * the previews stay independent pieces that all read the same source of truth.
 *
 * It takes no arguments: the editor opens on the same geometry for every source — the whole logo, inset by
 * `DEFAULT_BUSINESS_LOGO_PAD_PERCENT` — so the source's proportions decide nothing here.
 */
export const useBusinessLogoSquareTransformation = (): BusinessLogoSquareTransformationState => {
  const cropperImageRef = useRef<BusinessLogoCropperImage>(null);
  // cropperjs's zoom unit is canvasWidth / naturalWidth. This is that ratio at exactly "the image
  // covers the square" — captured when the cropper reports ready, because it opens at cover
  // (`viewMode: 3`). Every percent below is relative to it.
  const cropperCoverRatioRef = useRef<number | null>(null);
  const [aspectRatioAdjustment, setAspectRatioAdjustment] = useState<BusinessLogoAspectRatioAdjustment>(
    DEFAULT_BUSINESS_LOGO_ASPECT_RATIO_ADJUSTMENT,
  );
  const [padBackgroundColor, setPadBackgroundColor] = useState(BUSINESS_LOGO_PAD_BACKGROUND_WHITE);
  const [padPercent, setPadPercent] = useState(DEFAULT_BUSINESS_LOGO_PAD_PERCENT);
  const [isCropperReady, setIsCropperReady] = useState(false);
  const [cropZoomPercent, setCropZoomPercentState] = useState(MIN_BUSINESS_LOGO_CROP_ZOOM_PERCENT);
  const [croppedSourceArea, setCroppedSourceArea] = useState<BusinessLogoCroppedSourceArea | null>(null);

  const isPaddingShorterSide = aspectRatioAdjustment === BUSINESS_LOGO_ASPECT_RATIO_ADJUSTMENTS.padShorterSide;

  const syncCroppedSourceAreaFromCropper = () => {
    const cropper = cropperImageRef.current?.cropper;
    const cropRectangle = cropper?.getData(true);
    const imageData = cropper?.getImageData();
    if (!cropRectangle?.width || !cropRectangle?.height || !imageData?.naturalWidth || !imageData?.naturalHeight) {
      return;
    }

    setCroppedSourceArea({
      cropRectangle: {
        x: cropRectangle.x,
        y: cropRectangle.y,
        width: cropRectangle.width,
        height: cropRectangle.height,
      },
      sourceWidth: imageData.naturalWidth,
      sourceHeight: imageData.naturalHeight,
    });
  };

  const selectAspectRatioAdjustment = (nextAspectRatioAdjustment: BusinessLogoAspectRatioAdjustment) => {
    // Padding takes the cropper off the stage, so a stale "ready" would let Confirm read a dead instance
    // if the customer switched back and forth. The zoom resets with it: a fresh cropper opens at cover.
    setIsCropperReady(false);
    setCropZoomPercentState(MIN_BUSINESS_LOGO_CROP_ZOOM_PERCENT);
    setCroppedSourceArea(null);
    cropperCoverRatioRef.current = null;
    setAspectRatioAdjustment(nextAspectRatioAdjustment);
  };

  const markCropperReady = () => {
    // The cropper opens at exactly cover (`viewMode: 3` + the full-stage crop box), so the ratio it
    // reports now IS the 100% mark the slider scales from.
    const imageData = cropperImageRef.current?.cropper?.getImageData();
    if (imageData?.naturalWidth) {
      cropperCoverRatioRef.current = imageData.width / imageData.naturalWidth;
    }
    setCropZoomPercentState(MIN_BUSINESS_LOGO_CROP_ZOOM_PERCENT);
    setIsCropperReady(true);
  };

  const clampCropZoomPercent = (unclampedPercent: number): number =>
    Math.min(Math.max(unclampedPercent, MIN_BUSINESS_LOGO_CROP_ZOOM_PERCENT), MAX_BUSINESS_LOGO_CROP_ZOOM_PERCENT);

  const setCropZoomPercent = (nextCropZoomPercent: number) => {
    const coverRatio = cropperCoverRatioRef.current;
    const cropper = cropperImageRef.current?.cropper;
    if (!coverRatio || !cropper) {
      return;
    }
    const boundedPercent = clampCropZoomPercent(nextCropZoomPercent);
    setCropZoomPercentState(boundedPercent);
    // Zoom around the stage's centre, which is what the customer is looking at — without a pivot,
    // cropperjs keeps the canvas's top-left corner fixed, which reads as the image sliding away.
    const containerData = cropper.getContainerData();
    cropper.zoomTo((coverRatio * boundedPercent) / 100, {
      x: containerData.width / 2,
      y: containerData.height / 2,
    });
  };

  const syncCropZoomPercentFromCropperEvent = (event: CustomEvent<{ ratio: number }>) => {
    const coverRatio = cropperCoverRatioRef.current;
    if (!coverRatio) {
      return;
    }
    const eventPercent = Math.round((event.detail.ratio / coverRatio) * 100);
    if (eventPercent > MAX_BUSINESS_LOGO_CROP_ZOOM_PERCENT || eventPercent < MIN_BUSINESS_LOGO_CROP_ZOOM_PERCENT) {
      event.preventDefault();
      return;
    }
    setCropZoomPercentState(eventPercent);
  };

  const readTransformation = (): BusinessLogoSquareTransformation | null => {
    // Clamped on the way OUT, not only on the slider: the renderer draws exactly this value.
    const boundedPadPercent = clampBusinessLogoPadPercent(padPercent);

    if (isPaddingShorterSide) {
      return { aspectRatioAdjustment, padBackgroundColor, padPercent: boundedPadPercent };
    }

    // `getData(true)` rounds to whole pixels in the ORIGINAL image's coordinates, which is the coordinate
    // space `renderBusinessLogoSquareAsDataUrl` hands to `drawImage` as the source rect. Deliberately NOT
    // `getCroppedCanvas()`: that would read pixels out of the cropper's own <img>, which is loaded without
    // `crossOrigin` and would taint. The renderer loads its own copy, cross-origin-aware, instead.
    const cropRectangle = cropperImageRef.current?.cropper?.getData(true);
    if (!cropRectangle?.width || !cropRectangle?.height) {
      return null;
    }

    return {
      aspectRatioAdjustment,
      padBackgroundColor,
      padPercent: boundedPadPercent,
      cropRectangle: {
        x: cropRectangle.x,
        y: cropRectangle.y,
        width: cropRectangle.width,
        height: cropRectangle.height,
      },
    };
  };

  return {
    aspectRatioAdjustment,
    selectAspectRatioAdjustment,
    isPaddingShorterSide,
    padBackgroundColor,
    setPadBackgroundColor,
    padPercent,
    setPadPercent,
    cropperImageRef,
    markCropperReady,
    isCropperReady,
    canReadTransformation: isPaddingShorterSide || isCropperReady,
    cropZoomPercent,
    setCropZoomPercent,
    syncCropZoomPercentFromCropperEvent,
    croppedSourceArea,
    syncCroppedSourceAreaFromCropper,
    readTransformation,
  };
};
