import styles from './ListingServiceTitle.module.scss';
import { InfoIcon } from '@common/InfoIcon/InfoIcon';
import { classNames } from '@helpers/classNames';
import { Avatar, AvatarIcon } from '@vanguard/Avatar/Avatar';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { IconSize } from '@vanguard/Icon/Icon';
import { Link } from '@vanguard/Link/Link';
import { Render } from '@vanguard/Render/Render';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import React from 'react';
import { ListingServiceDisconnectButton } from './ListingServiceDisconnectButton/ListingServiceDisconnectButton';

export type ListingServiceTitleProps = {
  avatarIcon: AvatarIcon;
  smallAvatarIcon?: AvatarIcon;
  title: string;
  connectedAs?: string;
  publishedAs?: string;
  publishingAs?: string;
  getOwnershipPendingRequests?: number;
  getOwnershipCallback?: () => void;
  descriptionHeading?: string;
  description?: string;
  tooltipMessage?: string | React.ReactNode;
  disconnectCallback?: () => void;
  disconnectLoading?: boolean;
  connectedAsText?: string;
  disconnectText?: string;
  /** False for a title that is a name, not a translation key (X (Twitter), LinkedIn). */
  translateTitle?: boolean;
  /**
   * The platform card of the design language (ListingServiceCardRow): the title block on the card ground, and the
   * Disconnect button left to the card row, which places it itself.
   */
  insideSurfaceCard?: boolean;
};

export const ListingServiceTitle = (props: ListingServiceTitleProps) => {
  const {
    avatarIcon,
    smallAvatarIcon,
    title,
    disconnectCallback,
    descriptionHeading,
    description,
    connectedAs,
    publishedAs,
    publishingAs,
    disconnectLoading,
    getOwnershipCallback,
    getOwnershipPendingRequests = 0,
    tooltipMessage,
    connectedAsText,
    disconnectText,
    translateTitle = true,
    insideSurfaceCard = false,
  } = props;

  return (
    <ComponentContainer
      data-slot="listing-service-title"
      className={classNames(styles.container, insideSurfaceCard && styles.insideSurfaceCard)}
      testId={'ListingService_Title'}
    >
      <div className={styles.avatar}>
        {/* the design language's platform card: the 48 px logo with a 24 px badge logo (SWP-05) */}
        <Avatar icon={avatarIcon} size={insideSurfaceCard ? 'medium-large' : 'large'} />
        <Render if={!!smallAvatarIcon}>
          <div className={styles.smallAvatar}>
            <Avatar icon={smallAvatarIcon} size={insideSurfaceCard ? 'small' : undefined} />
          </div>
        </Render>
      </div>

      <div className={styles.info}>
        <div className={styles.title}>
          <Text
            className={styles.titleHeading}
            type={TextTypes.textIntro}
            fontWeight={FontWeights.bold}
            textTight={true}
            color={'--fn-fg'}
            testId={'ListingService_TitleText'}
            textWrap={'wrap'}
            display={'inline'}
            translate={translateTitle}
          >
            {title}
          </Text>
          <Render if={!!tooltipMessage}>
            <span className={styles.titleInfoIcon}>
              <InfoIcon message={tooltipMessage} theme={'dark'} size={IconSize.small} maxWidth={'fit-content'} />
            </span>
          </Render>
        </div>

        {connectedAs && (
          <div className={styles.connectInfo}>
            <Text type={TextTypes.textCaption} color="--fn-fg-light" replacements={{ connected_as: connectedAs }}>
              {connectedAsText ? connectedAsText : 'Connected as <em>%connected_as%</em>'}
            </Text>
          </div>
        )}

        {publishedAs && (
          <div className={styles.connectInfo}>
            <Text type={TextTypes.textCaption} color="--fn-fg-light">
              Published as
            </Text>
            <Text type={TextTypes.textCaption} color="var(--p500, var(--listing-service-account-ink))" testId={'ListingService_TitlePublishedAs'}>
              {publishedAs}
            </Text>
          </div>
        )}

        {publishingAs && (
          <div className={styles.connectInfo}>
            <Text type={TextTypes.textCaption} color="--fn-fg-light">
              Publishing as
            </Text>
            <Text type={TextTypes.textCaption} color="var(--p500, var(--listing-service-account-ink))" testId={'ListingService_TitlePublishedAs'}>
              {publishingAs}
            </Text>
          </div>
        )}

        {descriptionHeading && (
          <Text type={TextTypes.textCaption} fontWeight={FontWeights.bold} color="--fn-fg-light">
            {descriptionHeading}
          </Text>
        )}

        {description && (
          <Text type={TextTypes.textCaption} fontWeight={FontWeights.regular} color="--fn-fg-light">
            {description}
          </Text>
        )}

        {getOwnershipCallback && (
          <>
            <Link type={TextTypes.textCaption} fontWeight={FontWeights.regular} onClick={getOwnershipCallback}>
              {'Get ownership of your listing'}
            </Link>
            <Render if={getOwnershipPendingRequests === 1}>
              <Text type={TextTypes.textCaption} color={'--fn-fg-light'}>
                {'1 request pending'}
              </Text>
            </Render>
            <Render if={getOwnershipPendingRequests > 1}>
              <Text
                type={TextTypes.textCaption}
                color={'--fn-fg-light'}
                replacements={{ requests_number: getOwnershipPendingRequests }}
              >
                {'%requests_number% requests pending'}
              </Text>
            </Render>
          </>
        )}

        {disconnectCallback && !insideSurfaceCard && (
          <span className={styles.disconnectBtn}>
            <ListingServiceDisconnectButton
              title={title}
              translateTitle={translateTitle}
              disconnectText={disconnectText}
              disconnectCallback={disconnectCallback}
              disconnectLoading={disconnectLoading}
            />
          </span>
        )}
      </div>
    </ComponentContainer>
  );
};
