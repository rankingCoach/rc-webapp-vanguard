import React, { CSSProperties } from 'react';
import { classNames } from '@helpers/classNames';
import {
  BUSINESS_LOGO_PAD_BACKGROUND_TRANSPARENT,
  buildCroppedSourceAreaImageStyle,
  BusinessLogoCroppedSourceArea,
  clampBusinessLogoPadPercent,
  isSameBusinessLogoPadBackgroundColor,
} from '../business-logo-square-transformation';
import styles from './BusinessLogoSquarePreview.module.scss';

export interface BusinessLogoSquarePreviewProps {
  previewImageSrc: string;
  isPaddingShorterSide: boolean;
  padBackgroundColor: string;
  padPercent: number;
  /**
   * The part of the source the crop currently shows. When present (and cropping is selected) the
   * preview reproduces exactly that — the customer's drag and zoom included. Null falls back to a
   * centred cover, which is what the crop opens on anyway.
   */
  croppedSourceArea?: BusinessLogoCroppedSourceArea | null;
  className?: string;
}

/**
 * The square the business logo will become, at whatever size its container gives it — the one renderer
 * behind every preview in the editor (the two outcome tiles beside the controls and the two destination
 * tiles under them), so a preview can never disagree with another about what the result looks like.
 *
 * Padding mode is the output pixel for pixel: `object-fit: contain` inside a square in the chosen colour,
 * inset by `padPercent`, exactly as the canvas renderer draws it. Cropping mode positions the image by
 * ratio so the visible part is the live crop rectangle rather than a fixed centre crop.
 */
export const BusinessLogoSquarePreview = (props: BusinessLogoSquarePreviewProps) => {
  const { previewImageSrc, isPaddingShorterSide, padBackgroundColor, padPercent, croppedSourceArea, className } = props;

  const isPadBackgroundTransparent = isSameBusinessLogoPadBackgroundColor(
    padBackgroundColor,
    BUSINESS_LOGO_PAD_BACKGROUND_TRANSPARENT,
  );
  const isShowingTransparentPad = isPaddingShorterSide && isPadBackgroundTransparent;
  const squareStyle = {
    '--business-logo-pad-background':
      isPaddingShorterSide && !isPadBackgroundTransparent ? padBackgroundColor : 'transparent',
    '--business-logo-pad-inset': isPaddingShorterSide ? `${clampBusinessLogoPadPercent(padPercent)}%` : '0%',
  } as CSSProperties;

  // Cropping with a live rectangle: absolute ratios place the image so the box frames exactly it.
  // Everything else (padding, or a cropper that has not reported yet) is a plain contain / cover.
  const isShowingLiveCropRectangle = !isPaddingShorterSide && !!croppedSourceArea;

  return (
    <div
      className={classNames(styles.square, isShowingTransparentPad ? styles.squareTransparent : '', className ?? '')}
      style={squareStyle}
    >
      {/* Empty alt on purpose: this is a preview of the object the controls beside it operate on, not
          content that needs describing. */}
      <img
        className={classNames(
          styles.image,
          isShowingLiveCropRectangle
            ? styles.imageAtCropRectangle
            : isPaddingShorterSide
              ? styles.imageContained
              : styles.imageCovered,
        )}
        style={isShowingLiveCropRectangle ? buildCroppedSourceAreaImageStyle(croppedSourceArea) : undefined}
        src={previewImageSrc}
        alt={''}
      />
    </div>
  );
};
