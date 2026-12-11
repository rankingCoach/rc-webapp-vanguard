import React, { type RefObject, useState } from 'react';
import { Cropper } from 'react-cropper';
import { Text, TextTypes } from '@vanguard/Text/Text';
import { classNames } from '@helpers/classNames';
import { BusinessLogoSquarePreview } from '../BusinessLogoSquarePreview/BusinessLogoSquarePreview';
import type { BusinessLogoCropperImage } from '../use-business-logo-square-transformation';
import styles from './BusinessLogoSquareStage.module.scss';
import 'cropperjs/dist/cropper.css';

export interface BusinessLogoSquareStageProps {
  previewImageSrc: string;
  isPaddingShorterSide: boolean;
  padBackgroundColor: string;
  padPercent: number;
  cropperImageRef: RefObject<BusinessLogoCropperImage | null>;
  onCropperReady: () => void;
  /** The cropper's own zoom event (wheel / pinch) — the hook keeps the zoom slider in step with it. */
  onCropperZoom: (event: CustomEvent<{ ratio: number }>) => void;
  /** Fires on every move / zoom — the hook re-reads the rectangle so the preview tiles follow along. */
  onCropChange: () => void;
}

/**
 * The square the business logo will become, at whatever size its container gives it.
 *
 * Padding needs no cropper at all: an `<img>` with `object-fit: contain` inside a square in the chosen
 * colour IS the output, pixel for pixel, so the customer sees the real result rather than a simulation.
 *
 * Filling is the avatar-editor pattern every profile-picture dialog uses: the WINDOW is fixed — the
 * whole stage IS the future logo — and the customer drags the image under it and zooms. There is no
 * movable crop box: react-cropper is mounted with the crop box locked to the full stage
 * (`cropBoxMovable/cropBoxResizable: false`) and only ever surrenders the RECTANGLE (`getData`), never
 * `getCroppedCanvas()` — this `<img>` carries no `crossOrigin`, so reading its pixels would taint.
 * `renderBusinessLogoSquareAsDataUrl` loads its own, cross-origin-aware copy and draws that rectangle.
 *
 * The two dynamic values (a runtime colour and a runtime inset) travel as CSS custom properties, which
 * is the only way a stylesheet can take them; everything else is in the module.
 */
export const BusinessLogoSquareStage = (props: BusinessLogoSquareStageProps): React.JSX.Element => {
  const {
    previewImageSrc,
    isPaddingShorterSide,
    padBackgroundColor,
    padPercent,
    cropperImageRef,
    onCropperReady,
    onCropperZoom,
    onCropChange,
  } = props;

  // The "Drag to reposition" pill shows until the customer touches the stage once — it is a teaching
  // aid, not a permanent caption. State lives here because the stage remounts per crop session anyway.
  const [hasCustomerTouchedCropStage, setHasCustomerTouchedCropStage] = useState(false);
  const markCropStageTouched = () => setHasCustomerTouchedCropStage(true);

  if (!isPaddingShorterSide) {
    return (
      <div
        className={styles.stage}
        data-testid={'businessLogoCropStage'}
        onPointerDown={markCropStageTouched}
        onWheel={markCropStageTouched}
      >
        {/* `viewMode: 3` keeps the image COVERING the stage at all times (no zoom-out past cover, no
            gaps when dragging), `autoCropArea: 1` + the two `cropBox…: false` flags lock the crop box
            to the whole stage — so what the stage shows is exactly the square that will be produced,
            and dragging moves the IMAGE under a fixed window instead of a box over the image.
            `modal/guides/center/highlight: false` drop cropperjs's box chrome: with the box pinned
            full-stage the dimmed outside, the grid lines and the centre cross have nothing to say.
            `background: false` drops cropperjs's own checkerboard so the stage's surface stays the
            app's. */}
        <Cropper
          className={styles.cropper}
          src={previewImageSrc}
          aspectRatio={1}
          viewMode={3}
          autoCropArea={1}
          dragMode={'move'}
          cropBoxMovable={false}
          cropBoxResizable={false}
          toggleDragModeOnDblclick={false}
          guides={false}
          center={false}
          highlight={false}
          modal={false}
          background={false}
          responsive
          checkOrientation={false}
          ready={onCropperReady}
          zoom={onCropperZoom}
          crop={onCropChange}
          ref={cropperImageRef}
        />
        {/* Fades out on the first touch. `pointer-events: none`, so it never eats the drag it invites. */}
        <div
          className={classNames(styles.dragHint, hasCustomerTouchedCropStage ? styles.dragHintDismissed : '')}
          aria-hidden={hasCustomerTouchedCropStage}
        >
          <Text type={TextTypes.textCaption} color={'var(--fn-fg-on-dark)'}>
            {'Drag to reposition'}
          </Text>
        </div>
      </div>
    );
  }

  // Padding needs no cropper: the shared preview at full stage size IS the output, pixel for pixel —
  // the same component the outcome tiles and the destination tiles render, so the big square and the
  // small ones can never disagree.
  return (
    <div className={styles.stage} data-testid={'businessLogoPadStage'}>
      <BusinessLogoSquarePreview
        previewImageSrc={previewImageSrc}
        isPaddingShorterSide
        padBackgroundColor={padBackgroundColor}
        padPercent={padPercent}
      />
    </div>
  );
};
