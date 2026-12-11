import { classNames } from '@helpers/classNames';
import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
import type { AvatarIcon } from '@vanguard/Avatar/Avatar';
import { AvatarIconMap } from '@vanguard/Avatar/Avatar.enum';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { Render } from '@vanguard/Render/Render';
import type { TextReplacements } from '@vanguard/Text/Text';
import React, { type ReactNode } from 'react';
import styles from './ListingServiceConnectionDetails.module.scss';
import { ListingServiceTitle } from '../ListingServiceTitle/ListingServiceTitle';
import { ListingServiceCardRow } from './ListingServiceCardRow/ListingServiceCardRow';
import { ListingServiceConnectedStatus } from './ListingServiceConnectedStatus/ListingServiceConnectedStatus';

export type ListingServiceTitleConfigType = {
  avatarIcon?: AvatarIcon;
  smallAvatarIcon?: AvatarIcon;
  title: string;
  /** False for a title that is a name, not a translation key (X (Twitter), LinkedIn). */
  translateTitle?: boolean;
  getDisconnectAction: () => (() => void) | undefined;
  getDescription?: () => string | undefined;
  getConnectedAs?: () => string | undefined;
  getOwnershipCallback?: (() => void) | undefined;
  getOwnershipPendingRequests?: () => number | undefined;
  getConnectedAsText?: () => string | undefined;
  getDisconnectedText?: () => string | undefined;
  listingUrl?: string;
  viewListingUrlText?: string;
  viewListingUrlTextReplacements?: TextReplacements;
  isConnected?: boolean;
  disconnectLoading?: boolean;
  hasListingService?: boolean;
};

export type ListingServiceConnectionDetailsProps = {
  simplifiedView?: boolean;
  listingServiceTitleConfig: ListingServiceTitleConfigType;
  onConnectClick: () => void;
  instagramPageUrl?: string;
  renderInstagramNotice?: (className?: string) => ReactNode;
  /**
   * Rendered inside a SurfaceCard (cards layouts): no own border, padding or width cap, the SurfaceCard is the card.
   * Under the design language the card row of SWP-05 (ListingServiceCardRow).
   */
  insideSurfaceCard?: boolean;
};

export const ListingServiceConnectionDetails = (props: ListingServiceConnectionDetailsProps) => {
  const {
    simplifiedView = false,
    listingServiceTitleConfig,
    onConnectClick,
    instagramPageUrl,
    renderInstagramNotice,
    insideSurfaceCard = false,
  } = props;

  const hasDesignLanguage = useHasDesignLanguageAttribute();

  const {
    avatarIcon,
    smallAvatarIcon,
    title,
    translateTitle,
    getDisconnectAction,
    getDescription,
    getConnectedAs,
    getOwnershipCallback,
    getOwnershipPendingRequests,
    getConnectedAsText,
    getDisconnectedText,

    listingUrl,
    viewListingUrlText,
    viewListingUrlTextReplacements,

    isConnected,
    disconnectLoading,
    hasListingService,
  } = listingServiceTitleConfig;

  if (simplifiedView) {
    return (
      <ListingServiceTitle
        avatarIcon={avatarIcon ?? AvatarIconMap.gmb}
        title={title}
        translateTitle={translateTitle}
        connectedAs={getConnectedAs && getConnectedAs()}
        description={getDescription && getDescription()}
        disconnectLoading={disconnectLoading}
        disconnectCallback={undefined}
        getOwnershipCallback={getOwnershipCallback}
        getOwnershipPendingRequests={getOwnershipPendingRequests && getOwnershipPendingRequests()}
        tooltipMessage={undefined}
        smallAvatarIcon={smallAvatarIcon}
        connectedAsText={getConnectedAsText && getConnectedAsText()}
        disconnectText={getDisconnectedText && getDisconnectedText()}
      />
    );
  }

  if (insideSurfaceCard && hasDesignLanguage) {
    return (
      <ListingServiceCardRow
        listingServiceTitleConfig={listingServiceTitleConfig}
        onConnectClick={onConnectClick}
        instagramPageUrl={instagramPageUrl}
        renderInstagramNotice={renderInstagramNotice}
      />
    );
  }

  return (
    <div className={classNames(styles.listingContainer, insideSurfaceCard && styles.insideSurfaceCard)}>
      <div className={styles.listing}>
        <ListingServiceTitle
          avatarIcon={avatarIcon ?? AvatarIconMap.gmb}
          title={title}
          translateTitle={translateTitle}
          connectedAs={getConnectedAs && getConnectedAs()}
          description={getDescription && getDescription()}
          disconnectLoading={disconnectLoading}
          disconnectCallback={getDisconnectAction()}
          getOwnershipCallback={getOwnershipCallback}
          getOwnershipPendingRequests={getOwnershipPendingRequests && getOwnershipPendingRequests()}
          tooltipMessage={undefined}
          smallAvatarIcon={smallAvatarIcon}
          connectedAsText={getConnectedAsText && getConnectedAsText()}
          disconnectText={getDisconnectedText && getDisconnectedText()}
        />
        <Render if={!isConnected && hasListingService}>
          <Button
            type={ButtonTypes.muted}
            size={ButtonSizes.extraLarge}
            onClick={onConnectClick}
            testId={'ListingService_ConnectBtn'}
          >
            Connect
          </Button>
        </Render>

        <Render if={isConnected}>
          <ListingServiceConnectedStatus
            className={styles.status}
            linksClassName={styles.viewPage}
            listingUrl={listingUrl}
            viewListingUrlText={viewListingUrlText}
            viewListingUrlTextReplacements={viewListingUrlTextReplacements}
            instagramPageUrl={instagramPageUrl}
          />
        </Render>
      </div>

      <Render if={!!renderInstagramNotice} className={styles.infoBoxContainer}>
        {renderInstagramNotice?.()}
      </Render>
    </div>
  );
};
