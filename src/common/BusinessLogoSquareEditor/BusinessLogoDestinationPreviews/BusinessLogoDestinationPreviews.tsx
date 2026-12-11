import React from 'react';
import { Text, TextTypes } from '@vanguard/Text/Text';
import { classNames } from '@helpers/classNames';
import { BusinessLogoCroppedSourceArea } from '../business-logo-square-transformation';
import { BusinessLogoSquarePreview } from '../BusinessLogoSquarePreview/BusinessLogoSquarePreview';
import styles from './BusinessLogoDestinationPreviews.module.scss';

interface BusinessLogoDestination {
  labelText: string;
  /** Facebook maps a business logo onto its round profile picture, cutting the square's corners off. */
  isCircular: boolean;
}

const BUSINESS_LOGO_DESTINATIONS: BusinessLogoDestination[] = [
  { labelText: 'Directory listing', isCircular: false },
  { labelText: 'Profile picture', isCircular: true },
];

export interface BusinessLogoDestinationPreviewsProps {
  previewImageSrc: string;
  isPaddingShorterSide: boolean;
  padBackgroundColor: string;
  padPercent: number;
  /** The live crop rectangle, so these tiles follow the drag and zoom like every other preview. */
  croppedSourceArea?: BusinessLogoCroppedSourceArea | null;
}

/**
 * One quiet row under the choices: the square as directories list it, and the same square inside the
 * round profile-picture mask — because `LocationMediaItem` maps `SCOPE_LOGO` to Facebook's
 * `SCOPE_PROFILE`, and a full-bleed logo loses its corners to that circle. The caption says why the
 * row exists, so the circle never reads as an unexplained third variant of the logo.
 */
export const BusinessLogoDestinationPreviews = (props: BusinessLogoDestinationPreviewsProps) => {
  const { previewImageSrc, isPaddingShorterSide, padBackgroundColor, padPercent, croppedSourceArea } = props;

  return (
    <div className={styles.previews} data-testid={'businessLogoDestinationPreviews'}>
      <div className={styles.tiles}>
        {BUSINESS_LOGO_DESTINATIONS.map((destination) => (
          <div key={destination.labelText} className={styles.preview}>
            <div className={classNames(styles.frame, destination.isCircular ? styles.frameCircular : '')}>
              <BusinessLogoSquarePreview
                previewImageSrc={previewImageSrc}
                isPaddingShorterSide={isPaddingShorterSide}
                padBackgroundColor={padBackgroundColor}
                padPercent={padPercent}
                croppedSourceArea={croppedSourceArea}
              />
            </div>
            <Text type={TextTypes.textHelp}>{destination.labelText}</Text>
          </div>
        ))}
      </div>
      <Text type={TextTypes.textHelp} className={styles.caption}>
        {'Some platforms show your logo in a circle, which trims the corners.'}
      </Text>
    </div>
  );
};
