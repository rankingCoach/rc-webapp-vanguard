import styles from './DirectoriesCardStatus.module.scss';
import { TextIcon } from '@common/TextIcon/TextIcon';
import { alignItemsCenter, dFlex, dFlexColumn, gap1 } from '@globalStyles';
import { classNames } from '@helpers/classNames';
import { Button, ButtonTypes } from '@vanguard/Button/Button';
import { IconSize } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Link } from '@vanguard/Link/Link';
import { StatusBadge } from '@vanguard/StatusBadge/StatusBadge';
import { Text, TextTypes } from '@vanguard/Text/Text';
import type { DirectoriesListCardProps } from './types';

export type DirectoriesCardStatusProps = DirectoriesListCardProps & {
  /** opens the card's expanded part — the "Details" link of a "No access" card */
  onOpenDetails?: () => void;
  /**
   * `cards`: the card header carries the status tag, so only the status note renders here; "View listing" becomes a
   * muted button right below the card header.
   */
  layout?: 'panel' | 'cards';
};

export const DirectoriesCardStatus = (props: DirectoriesCardStatusProps) => {
  const {
    onOpenDetails,
    onOpenListing,
    isDuplicateProvider,
    link,
    publishDelay,
    noLinkMessage,
    status,
    statusDetails,
    pendingStage,
    pendingSince,
    pendingSinceIsSubmission,
    expectedConfirmationDays,
    layout = 'panel',
  } = props;
  const isInCard = layout === 'cards';

  const StatusDescription = () => {
    /**
     * Publishing
     */
    if (status === 'publishing') {
      if (pendingStage === 'ownerAction') {
        return (
          <TextIcon
            icon={IconNames.exclamation}
            iconColor={'--w400'}
            iconSize={IconSize.small}
            textType={TextTypes.textHelp}
            textColor={'--fn-fg-light'}
            textTight={true}
          >
            The directory asks you to confirm this listing — check the directory&apos;s message
          </TextIcon>
        );
      }

      // collapsed: when it was submitted, how long publishing usually takes (the expanded part says what it means); no
      // date sentence without a date ("Waiting since at least undefined.")
      return (
        <div className={isInCard ? styles.noteInCard : classNames(dFlexColumn)}>
          {pendingSince && (
            <Text
              color={'--fn-fg-light'}
              type={TextTypes.textHelp}
              textTight={true}
              replacements={{ date: pendingSince }}
            >
              {pendingSinceIsSubmission ? 'Submitted on %date%.' : 'Waiting since at least %date%.'}
            </Text>
          )}
          {expectedConfirmationDays !== undefined && (
            <Text
              color={'--fn-fg-light'}
              type={TextTypes.textHelp}
              textTight={true}
              replacements={{ count: expectedConfirmationDays }}
            >
              Publishing takes about %count% day(s).
            </Text>
          )}
        </div>
      );
    }

    /**
     * Checker | notListed, incomplete
     */
    if (status === 'notListed' || status === 'incomplete') {
      if (publishDelay) {
        return (
          <div className={isInCard ? styles.noteInCard : classNames(dFlex)}>
            <Text
              color={'--fn-fg-light'}
              type={TextTypes.textHelp}
              textTight={true}
              replacements={{
                publish_delay_days: publishDelay,
              }}
            >
              Publish delay %publish_delay_days%
            </Text>
          </div>
        );
      }
    }

    if (status === 'noAccess') {
      if (isDuplicateProvider) {
        return (
          <div className={isInCard ? styles.noteInCard : classNames(dFlex)}>
            <Text color={'--fn-fg-light'} type={TextTypes.textHelp} textTight={true}>
              {"Listings can't be created because another service provider handles it."}
            </Text>
          </div>
        );
      }
      // collapsed: a short note plus "Details", which opens the card (the reasons and solutions live there)
      return (
        <div className={isInCard ? styles.noteInCard : classNames(dFlex, gap1, alignItemsCenter)}>
          <Text color={'--fn-fg-light'} type={TextTypes.textHelp} textTight={true}>
            Problem with publishing.
          </Text>
          {onOpenDetails && (
            <Link type={TextTypes.textHelp} onClick={onOpenDetails}>
              Details
            </Link>
          )}
        </div>
      );
    }

    if (link) {
      if (isInCard && onOpenListing) {
        return (
          <div className={styles.viewListingInCard}>
            <Button
              type={ButtonTypes.muted}
              icon={IconNames.newTab}
              iconPosition={'right'}
              onClick={onOpenListing}
              testId={'DirectoriesCardStatus_ViewListing'}
            >
              {'View listing'}
            </Button>
          </div>
        );
      }

      return (
        <Link href={link ?? ''} color={'--p500'} target={'_blank'} newTabIcon={true}>
          View listing
        </Link>
      );
    }

    if (noLinkMessage) {
      const noDirectLink = (
        <Text color={'--fn-fg-light'} type={TextTypes.textHelp} textTight={true}>
          No direct link
        </Text>
      );

      return isInCard ? <div className={styles.noteInCard}>{noDirectLink}</div> : noDirectLink;
    }

    return null;
  };

  /**
   * Return view
   */
  if (isInCard) {
    return <StatusDescription />;
  }

  return (
    <div className={styles.container}>
      <div className={classNames(styles.description)}>
        <StatusDescription />
      </div>

      <div className={styles.badge}>
        <StatusBadge status={statusDetails.statusBadgeStatus} hideIcon={true} text={statusDetails.readableStatus} />
      </div>
    </div>
  );
};
