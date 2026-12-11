import React, { useState } from 'react';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import { Render } from '@vanguard/Render/Render';
import { Slider } from '@vanguard/Slider/Slider';
import { BusinessLogoDestinationPreviews } from './BusinessLogoDestinationPreviews/BusinessLogoDestinationPreviews';
import { BusinessLogoSquareControls } from './BusinessLogoSquareControls/BusinessLogoSquareControls';
import { BusinessLogoSquareStage } from './BusinessLogoSquareStage/BusinessLogoSquareStage';
import {
  BusinessLogoSquareTransformation,
  canBusinessLogoSourceBeTransparent,
  isBusinessLogoSourceSquare,
  MAX_BUSINESS_LOGO_PAD_PERCENT,
} from './business-logo-square-transformation';
import {
  MAX_BUSINESS_LOGO_CROP_ZOOM_PERCENT,
  MIN_BUSINESS_LOGO_CROP_ZOOM_PERCENT,
  useBusinessLogoSquareTransformation,
} from './use-business-logo-square-transformation';
import styles from './BusinessLogoSquareEditor.module.scss';

export interface BusinessLogoSquareEditorProps {
  previewImageSrc: string;
  /**
   * From `MediaManagerImage.width`/`height`, both null for a vector SVG. They decide only whether the
   * "generate a square version" offer appears — the editor opens on the whole logo either way.
   */
  sourceWidth?: number | null;
  sourceHeight?: number | null;
  /** From `MediaManagerImage.mimeType` — decides whether Transparent is worth offering. */
  sourceMimeType?: string | null;
  /** Changes the confirm button to "Replace…" and warns that the current logo leaves the directories. */
  hasExistingBusinessLogo: boolean;
  onGenerateSquareVersion?: () => void;
  onConfirm: (transformation: BusinessLogoSquareTransformation) => Promise<void>;
  onCancel: () => void;
}

/**
 * Turns a Media Manager image into the 1:1 the business logo has to be, and hands the caller the GEOMETRY the
 * customer approved — the caller renders it (`renderBusinessLogoSquareAsDataUrl`) and uploads the bytes. The
 * business logo is validated at `aspectRatioTolerance: 0.0` and today the only correction in the codebase is a
 * centre crop, so a wide wordmark loses ~44% of its width silently; this editor is where the customer chooses
 * padding over that.
 *
 * Canvas-first: the stage is the working surface, and the ONE control that directly manipulates what the
 * stage shows (Padding while containing, Zoom while cropping) sits immediately under it, where every
 * avatar editor puts it. The decisions — which outcome, which background — live beside it as tiles that
 * render the customer's own logo both ways.
 *
 * Setting the logo is ONE confirmed action, never a live preview side effect: `updateToArgus()` deletes the
 * previous LOGO item from every connected directory through a per-directory async state machine, which is
 * not something to start on a slider drag.
 *
 * This panel is the ONE editor every entry point shows, always inside `BusinessLogoSquareEditorModal`.
 */
export const BusinessLogoSquareEditor = (props: BusinessLogoSquareEditorProps) => {
  const {
    previewImageSrc,
    sourceWidth,
    sourceHeight,
    sourceMimeType,
    hasExistingBusinessLogo,
    onGenerateSquareVersion,
    onConfirm,
    onCancel,
  } = props;

  const [isConfirming, setIsConfirming] = useState(false);
  const {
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
    canReadTransformation,
    cropZoomPercent,
    setCropZoomPercent,
    syncCropZoomPercentFromCropperEvent,
    croppedSourceArea,
    syncCroppedSourceAreaFromCropper,
    readTransformation,
  } = useBusinessLogoSquareTransformation();

  const confirmLabel = hasExistingBusinessLogo ? 'Replace business logo' : 'Use as business logo';

  const handleConfirm = async () => {
    const transformation = readTransformation();
    if (!transformation || isConfirming) {
      return;
    }

    setIsConfirming(true);
    try {
      await onConfirm(transformation);
    } catch {
      // The caller owns the failure message — the editor only has to become usable again so the
      // customer can retry without rebuilding the crop.
    } finally {
      setIsConfirming(false);
    }
  };

  return (
    <div className={styles.editor}>
      <div className={styles.columns}>
        <div className={styles.stageColumn}>
          <BusinessLogoSquareStage
            previewImageSrc={previewImageSrc}
            isPaddingShorterSide={isPaddingShorterSide}
            padBackgroundColor={padBackgroundColor}
            padPercent={padPercent}
            cropperImageRef={cropperImageRef}
            onCropperReady={markCropperReady}
            onCropperZoom={syncCropZoomPercentFromCropperEvent}
            onCropChange={syncCroppedSourceAreaFromCropper}
          />

          {/* The one direct canvas manipulation, right under the canvas: the inset while containing, the
              zoom while cropping. Same spot in both modes, so the hand never has to relearn the layout. */}
          <div className={styles.stageSlider}>
            <div className={styles.stageSliderLabelRow}>
              <Text type={TextTypes.text} fontWeight={FontWeights.medium}>
                {isPaddingShorterSide ? 'Padding' : 'Zoom'}
              </Text>
              <Text type={TextTypes.textCaption} translate={false}>
                {isPaddingShorterSide ? `${padPercent}%` : `${cropZoomPercent}%`}
              </Text>
            </div>
            {isPaddingShorterSide ? (
              <Slider
                value={padPercent}
                min={0}
                max={MAX_BUSINESS_LOGO_PAD_PERCENT}
                step={1}
                disabled={isConfirming}
                onValueChange={(nextPadPercent) => {
                  if (typeof nextPadPercent === 'number') setPadPercent(nextPadPercent);
                }}
              />
            ) : (
              <Slider
                value={cropZoomPercent}
                min={MIN_BUSINESS_LOGO_CROP_ZOOM_PERCENT}
                max={MAX_BUSINESS_LOGO_CROP_ZOOM_PERCENT}
                step={5}
                disabled={isConfirming || !isCropperReady}
                onValueChange={(nextCropZoomPercent) => {
                  if (typeof nextCropZoomPercent === 'number') setCropZoomPercent(nextCropZoomPercent);
                }}
              />
            )}
          </div>
        </div>

        <div className={styles.controlsColumn}>
          <BusinessLogoSquareControls
            previewImageSrc={previewImageSrc}
            aspectRatioAdjustment={aspectRatioAdjustment}
            onAspectRatioAdjustmentChange={selectAspectRatioAdjustment}
            padBackgroundColor={padBackgroundColor}
            onPadBackgroundColorChange={setPadBackgroundColor}
            padPercent={padPercent}
            croppedSourceArea={croppedSourceArea}
            canSourceBeTransparent={canBusinessLogoSourceBeTransparent(sourceMimeType)}
            isSourceSquare={isBusinessLogoSourceSquare(sourceWidth, sourceHeight)}
            onGenerateSquareVersion={onGenerateSquareVersion}
            disabled={isConfirming}
          />

          {/* Under the decisions rather than under the stage: it is the last thing to check before
              confirming, and it is what fills the column instead of leaving it half empty. */}
          <BusinessLogoDestinationPreviews
            previewImageSrc={previewImageSrc}
            isPaddingShorterSide={isPaddingShorterSide}
            padBackgroundColor={padBackgroundColor}
            padPercent={padPercent}
            croppedSourceArea={croppedSourceArea}
          />
        </div>
      </div>

      <div className={styles.footer}>
        {/* The consequence, spelled out where the button is: the previous logo is deleted from every
            connected directory, not merely replaced in our own database. */}
        <Render if={hasExistingBusinessLogo}>
          <Text type={TextTypes.textHelp}>{'Your current logo will be removed from connected directories.'}</Text>
        </Render>
        <div className={styles.footerActions}>
          <Button type={ButtonTypes.muted} size={ButtonSizes.extraLarge} disabled={isConfirming} onClick={onCancel}>
            {'Cancel'}
          </Button>
          <Button
            size={ButtonSizes.extraLarge}
            type={ButtonTypes.primary}
            disabled={isConfirming || !canReadTransformation}
            testId={'confirmBusinessLogo'}
            onClick={handleConfirm}
          >
            {isConfirming ? 'Saving...' : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
};
