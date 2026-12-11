import { AvatarIconMap } from '@vanguard/Avatar/Avatar.enum';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { Render } from '@vanguard/Render/Render';
import React, { type ReactNode } from 'react';
import styles from './ListingServiceCardRow.module.scss';
import { classNames } from '@helpers/classNames';
import { ListingServiceTitle } from '@common/ListingServiceTitle/ListingServiceTitle';
import { ListingServiceDisconnectButton } from '@common/ListingServiceTitle/ListingServiceDisconnectButton/ListingServiceDisconnectButton';
import type { ListingServiceTitleConfigType } from '../ListingServiceConnectionDetails';
import { ListingServiceConnectedStatus } from '../ListingServiceConnectedStatus/ListingServiceConnectedStatus';

export interface ListingServiceCardRowProps {
  listingServiceTitleConfig: ListingServiceTitleConfigType;
  onConnectClick: () => void;
  /** Facebook only: the connected Instagram page. */
  instagramPageUrl?: string;
  renderInstagramNotice?: (className?: string) => ReactNode;
}

/**
 * A platform card of the design language (SWP-05, SWP-21), rendered inside a SurfaceCard: logo, name and caption
 * left, the status with the page link or "Connect" right, "Disconnect" under the caption. Below 768 px everything
 * stacks: status and link in one line under the caption, then the action.
 */
export const ListingServiceCardRow = (props: ListingServiceCardRowProps) => {
  const { listingServiceTitleConfig, onConnectClick, instagramPageUrl, renderInstagramNotice } = props;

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

  const disconnectAction = getDisconnectAction();
  const disconnectText = getDisconnectedText && getDisconnectedText();

  return (
    <div className={styles.card}>
      <div className={classNames(styles.row, disconnectAction && styles.withAction)}>
        <div className={styles.title}>
          <ListingServiceTitle
            avatarIcon={avatarIcon ?? AvatarIconMap.gmb}
            title={title}
            translateTitle={translateTitle}
            connectedAs={getConnectedAs && getConnectedAs()}
            description={getDescription && getDescription()}
            getOwnershipCallback={getOwnershipCallback}
            getOwnershipPendingRequests={getOwnershipPendingRequests && getOwnershipPendingRequests()}
            smallAvatarIcon={smallAvatarIcon}
            connectedAsText={getConnectedAsText && getConnectedAsText()}
            insideSurfaceCard={true}
          />
        </div>

        <Render if={!isConnected && !!hasListingService}>
          <div className={styles.aside}>
            <Button
              type={ButtonTypes.muted}
              size={ButtonSizes.large}
              className={styles.connectButton}
              onClick={onConnectClick}
              testId={'ListingService_ConnectBtn'}
            >
              Connect
            </Button>
          </div>
        </Render>

        <Render if={!!isConnected}>
          <ListingServiceConnectedStatus
            className={classNames(styles.aside, styles.status)}
            badgeClassName={styles.badge}
            linksClassName={styles.links}
            listingUrl={listingUrl}
            viewListingUrlText={viewListingUrlText}
            viewListingUrlTextReplacements={viewListingUrlTextReplacements}
            instagramPageUrl={instagramPageUrl}
          />
        </Render>

        {disconnectAction && (
          <div className={styles.action}>
            <ListingServiceDisconnectButton
              title={title}
              translateTitle={translateTitle}
              disconnectText={disconnectText}
              disconnectCallback={disconnectAction}
              disconnectLoading={disconnectLoading}
              size={ButtonSizes.medium}
              className={styles.disconnectButton}
            />
          </div>
        )}
      </div>

      {renderInstagramNotice?.(styles.notice)}
    </div>
  );
};
