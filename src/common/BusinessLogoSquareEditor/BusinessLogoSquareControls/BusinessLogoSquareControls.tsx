import React, { useState } from 'react';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { ColorPicker } from '@vanguard/ColorPicker/ColorPicker';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import { Icon } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { TEXT_INK } from '@helpers/text-ink';
import { LineAlert } from '@vanguard/LineAlert/LineAlert';
import { Popover } from '@vanguard/Popover/Popover';
import { Render } from '@vanguard/Render/Render';
import { classNames } from '@helpers/classNames';
import { hostWritingStyle, translationService } from '@services/translation.service';
import { MediaOptionTiles } from '@common/MediaOptionTiles/MediaOptionTiles';
import {
  BUSINESS_LOGO_ASPECT_RATIO_ADJUSTMENTS,
  BUSINESS_LOGO_PAD_BACKGROUND_BLACK,
  BUSINESS_LOGO_PAD_BACKGROUND_TRANSPARENT,
  BUSINESS_LOGO_PAD_BACKGROUND_WHITE,
  BusinessLogoAspectRatioAdjustment,
  BusinessLogoCroppedSourceArea,
  isSameBusinessLogoPadBackgroundColor,
} from '../business-logo-square-transformation';
import { BusinessLogoSquarePreview } from '../BusinessLogoSquarePreview/BusinessLogoSquarePreview';
import styles from './BusinessLogoSquareControls.module.scss';

interface BusinessLogoPadBackgroundSwatch {
  padBackgroundColor: string;
  labelText: string;
  /** Alpha-0 hex cannot be painted as a colour — the swatch shows a checkerboard instead. */
  isTransparent: boolean;
}

const PAD_BACKGROUND_SWATCHES: BusinessLogoPadBackgroundSwatch[] = [
  { padBackgroundColor: BUSINESS_LOGO_PAD_BACKGROUND_WHITE, labelText: 'White', isTransparent: false },
  { padBackgroundColor: BUSINESS_LOGO_PAD_BACKGROUND_BLACK, labelText: 'Black', isTransparent: false },
  { padBackgroundColor: BUSINESS_LOGO_PAD_BACKGROUND_TRANSPARENT, labelText: 'Transparent', isTransparent: true },
];

export interface BusinessLogoSquareControlsProps {
  previewImageSrc: string;
  aspectRatioAdjustment: BusinessLogoAspectRatioAdjustment;
  onAspectRatioAdjustmentChange: (aspectRatioAdjustment: BusinessLogoAspectRatioAdjustment) => void;
  padBackgroundColor: string;
  onPadBackgroundColorChange: (padBackgroundColor: string) => void;
  /** Mirrored into the "Whole logo" tile, so the tile shows the inset the stage is showing. */
  padPercent: number;
  /** Mirrored into the "Cropped to fill" tile, so it shows the rectangle the customer dragged to. */
  croppedSourceArea?: BusinessLogoCroppedSourceArea | null;
  /** False for a JPEG source, whose bytes cannot carry an alpha channel. */
  canSourceBeTransparent: boolean;
  /** True when the source is already ~1:1, which hides the regeneration hint — there is nothing to lose. */
  isSourceSquare: boolean;
  /** Omitted where regeneration is not on offer (no AI logo generation on the plan, or no generator in reach). */
  onGenerateSquareVersion?: () => void;
  disabled?: boolean;
}

/**
 * The editor's DECISION column: which of the two outcomes, and (for the contained one) which background.
 * Both outcomes are shown as tiles rendering the customer's own logo, live against the current background
 * and inset — the same tile language the logo generator's shape/lockup choices use. The direct canvas
 * manipulation (padding / zoom slider, dragging) lives with the stage, not here.
 */
export const BusinessLogoSquareControls = (props: BusinessLogoSquareControlsProps) => {
  const {
    previewImageSrc,
    aspectRatioAdjustment,
    onAspectRatioAdjustmentChange,
    padBackgroundColor,
    onPadBackgroundColorChange,
    padPercent,
    croppedSourceArea,
    canSourceBeTransparent,
    isSourceSquare,
    onGenerateSquareVersion,
    disabled,
  } = props;

  const isPaddingShorterSide = aspectRatioAdjustment === BUSINESS_LOGO_ASPECT_RATIO_ADJUSTMENTS.padShorterSide;
  const swatches = PAD_BACKGROUND_SWATCHES.filter((swatch) => canSourceBeTransparent || !swatch.isTransparent);
  const isCustomPadBackgroundColor = !swatches.some((swatch) =>
    isSameBusinessLogoPadBackgroundColor(swatch.padBackgroundColor, padBackgroundColor),
  );

  // The hex field is revealed, never permanently mounted: a mounted `ColorPicker` normalises its value on
  // mount (#FFFFFF came back as #feffff), which silently moved the colour off the White swatch and left
  // the row with nothing selected.
  const [isCustomPadBackgroundColorOpen, setIsCustomPadBackgroundColorOpen] = useState(isCustomPadBackgroundColor);

  return (
    <div className={styles.controls}>
      <div className={styles.control}>
        <MediaOptionTiles
          name={'businessLogoAspectRatioAdjustment'}
          groupLabel={'How it fills the square'}
          value={aspectRatioAdjustment}
          glyphHeight={'tall'}
          options={[
            {
              value: BUSINESS_LOGO_ASPECT_RATIO_ADJUSTMENTS.padShorterSide,
              labelText: 'Whole logo',
              // Each tile shows the customer's own logo as THAT option would produce it, live: the
              // contained one takes the background and inset, the cropped one the dragged rectangle.
              glyph: (
                <BusinessLogoSquarePreview
                  className={styles.outcomeGlyph}
                  previewImageSrc={previewImageSrc}
                  isPaddingShorterSide
                  padBackgroundColor={padBackgroundColor}
                  padPercent={padPercent}
                />
              ),
            },
            {
              value: BUSINESS_LOGO_ASPECT_RATIO_ADJUSTMENTS.cropLongerSide,
              labelText: 'Cropped to fill',
              glyph: (
                <BusinessLogoSquarePreview
                  className={styles.outcomeGlyph}
                  previewImageSrc={previewImageSrc}
                  isPaddingShorterSide={false}
                  padBackgroundColor={padBackgroundColor}
                  padPercent={padPercent}
                  croppedSourceArea={croppedSourceArea}
                />
              ),
            },
          ]}
          disabled={disabled}
          testId={'businessLogoAspectRatioAdjustment'}
          onChange={onAspectRatioAdjustmentChange}
        />
        {/* One line, swapped with the mode: the two modes take opposite interactions (pick a background
            vs drag the image), and without this line "Cropped to fill" looks like a broken "Whole logo". */}
        <Text type={TextTypes.textHelp}>
          {isPaddingShorterSide
            ? 'Your whole logo stays visible. The space around it takes the background color.'
            : 'Your logo covers the whole square. Drag it to choose what stays visible.'}
        </Text>
      </div>

      <Render if={isPaddingShorterSide}>
        <div className={styles.control}>
          <Text type={TextTypes.text} fontWeight={FontWeights.medium}>
            {'Background'}
          </Text>
          <div className={styles.swatches}>
            {swatches.map((swatch) => (
              <Popover key={swatch.padBackgroundColor} message={swatch.labelText} position={'top'}>
                <button
                  type={'button'}
                  className={classNames(
                    styles.swatch,
                    swatch.isTransparent ? styles.swatchTransparent : '',
                    isSameBusinessLogoPadBackgroundColor(swatch.padBackgroundColor, padBackgroundColor)
                      ? styles.swatchSelected
                      : '',
                  )}
                  style={swatch.isTransparent ? undefined : { background: swatch.padBackgroundColor }}
                  aria-label={translationService.get(swatch.labelText, undefined, undefined, hostWritingStyle()).value}
                  aria-pressed={isSameBusinessLogoPadBackgroundColor(swatch.padBackgroundColor, padBackgroundColor)}
                  disabled={disabled}
                  onClick={() => {
                    setIsCustomPadBackgroundColorOpen(false);
                    onPadBackgroundColorChange(swatch.padBackgroundColor);
                  }}
                />
              </Popover>
            ))}

            {/* The fourth swatch opens the hex field instead of setting a colour — the custom colour is
                whatever the field then reports. */}
            <Popover message={'Custom color'} position={'top'}>
              <button
                type={'button'}
                className={classNames(
                  styles.swatch,
                  styles.swatchCustom,
                  isCustomPadBackgroundColor ? styles.swatchSelected : '',
                )}
                style={isCustomPadBackgroundColor ? { background: padBackgroundColor } : undefined}
                aria-label={translationService.get('Custom color', undefined, undefined, hostWritingStyle()).value}
                aria-pressed={isCustomPadBackgroundColorOpen}
                disabled={disabled}
                onClick={() => setIsCustomPadBackgroundColorOpen(!isCustomPadBackgroundColorOpen)}
              >
                <Render if={!isCustomPadBackgroundColor}>
                  <Icon forceSize={16} color={'var(--fn-fg-light)'}>
                    {IconNames.edit}
                  </Icon>
                </Render>
              </button>
            </Popover>
          </div>

          <Render if={isCustomPadBackgroundColorOpen}>
            <ColorPicker
              label={'Custom background color'}
              color={padBackgroundColor}
              maxWidth={'220px'}
              testId={'padBackgroundColor'}
              onColorChange={onPadBackgroundColorChange}
            />
          </Render>
        </div>
      </Render>

      {/* A padded 16:9 wordmark is compliant but reads at a fraction of a round avatar's diameter, so a
          square version generated from scratch is the better logo whenever one can be had. Padding stays
          the answer for an uploaded raster that cannot be regenerated. */}
      <Render if={!isSourceSquare && !!onGenerateSquareVersion}>
        <div className={styles.control}>
          {/* Shape-neutral on purpose: this same hint carries a 16:9 wordmark, a tall lockup and an SVG
              of unknown proportions, and a key that claims "wider than it is tall" is wrong for two of
              the three. */}
          <div className={styles.notice}>
            <LineAlert type={'info'} textType={TextTypes.textHelp} textColor={TEXT_INK}>
              {
                'This logo is not square. Padding keeps every letter, but a square version reads better as a profile picture.'
              }
            </LineAlert>
          </div>
          <Button
            type={ButtonTypes.muted}
            size={ButtonSizes.extraLarge}
            icon={IconNames.ai}
            iconPosition={'left'}
            disabled={disabled}
            testId={'generateSquareVersion'}
            onClick={onGenerateSquareVersion}
          >
            {'Generate a square version'}
          </Button>
        </div>
      </Render>
    </div>
  );
};
