import { translationService } from '@services/translation.service';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { ModalService } from '@vanguard/Modal';
import React from 'react';
import { getDisconnectPlatformNameFromButtonText } from './get-disconnect-platform-name';

export interface ListingServiceDisconnectButtonProps {
  /** The platform card's title; names the platform in the confirm dialog when the button text names none. */
  title: string;
  /** False for a title that is a name, not a translation key (X (Twitter), LinkedIn). */
  translateTitle?: boolean;
  disconnectText?: string;
  disconnectCallback: () => void;
  disconnectLoading?: boolean;
  size?: ButtonSizes;
  className?: string;
}

/** The muted "Disconnect" button of a platform card; asks for confirmation before it disconnects. */
export const ListingServiceDisconnectButton = (props: ListingServiceDisconnectButtonProps) => {
  const {
    title,
    translateTitle = true,
    disconnectText,
    disconnectCallback,
    disconnectLoading,
    size = ButtonSizes.small,
    className,
  } = props;

  const openDisconnectConfirmation = () => {
    // "Disconnect Facebook" names its platform; a bare "Disconnect" (X, LinkedIn) takes the card's title
    const platformName =
      getDisconnectPlatformNameFromButtonText(disconnectText) ??
      (translateTitle ? translationService.get(title).value : title);

    ModalService.openConfirmModal({
      closeFn: (response) => {
        if (response.isOk) {
          disconnectCallback();
        }
      },
      title: 'Disconnect %platform%?',
      message:
        "You can reconnect %platform% later. Until then, publishing and engagement features for this platform won't work.",
      positiveCtaText: 'Disconnect',
      negativeCtaText: 'Cancel',
      headerType: 'default',
      replacements: { platform: platformName },
    });
  };

  return (
    <Button
      type={ButtonTypes.muted}
      isLoading={disconnectLoading}
      size={size}
      className={className}
      onClick={openDisconnectConfirmation}
      testId={'ListingService_TitleDisconnectBtn'}
    >
      {disconnectText ? disconnectText : 'Disconnect'}
    </Button>
  );
};
