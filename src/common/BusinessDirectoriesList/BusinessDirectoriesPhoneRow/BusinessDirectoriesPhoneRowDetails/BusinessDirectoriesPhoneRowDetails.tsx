import styles from './BusinessDirectoriesPhoneRowDetails.module.scss';
import type { LucideIcon } from 'lucide-react';
import { Check, CircleAlert, Clock, Link2, RefreshCw, ShieldCheck, TriangleAlert, X } from 'lucide-react';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Text } from '@vanguard/Text/Text';
import { directoryErrorActionLead } from '@common/BusinessDirectoriesCard/DirectoriesCardCollapsible';
import { DirectoryPhoneFields } from './DirectoryPhoneFields';
import { Link } from '@vanguard/Link/Link';
import type { BusinessDirectoryStatus } from '@common/BusinessDirectoriesCard/types';
import type { DirectoryListEntry } from '../../BusinessDirectoriesList';
import { DirectoryPhoneLine, type DirectoryPhoneLineTone } from './DirectoryPhoneLine/DirectoryPhoneLine';
import { DirectoryPhoneNetwork } from './DirectoryPhoneNetwork/DirectoryPhoneNetwork';

export type BusinessDirectoriesPhoneRowDetailsProps = DirectoryListEntry & {
  detailsId: string;
};

/** The status line's icon and tone per status (SWP-58 note 3). */
const STATUS_LINE: Record<BusinessDirectoryStatus, { icon: LucideIcon; tone: DirectoryPhoneLineTone }> = {
  listed: { icon: Check, tone: 'ok' },
  published: { icon: Check, tone: 'ok' },
  incomplete: { icon: CircleAlert, tone: 'warn' },
  notListed: { icon: X, tone: 'err' },
  noAccess: { icon: X, tone: 'err' },
  publishing: { icon: RefreshCw, tone: 'neutral' },
};

/**
 * The open directory on the phone (SWP-58 A to E, question S39): what the desktop card shows, as lines of a 28 px icon
 * column under the logo and the text under the name, in this order: the owner's task, the status line(s), the field
 * check, protection, the Bing note, "No direct link", the verdict, the last check, "View listing", "Report a problem",
 * the extended network. The data is the card's (one mapper).
 */
export const BusinessDirectoriesPhoneRowDetails = (props: BusinessDirectoriesPhoneRowDetailsProps) => {
  const {
    detailsId,
    status,
    statusDetails,
    link,
    lastCheck,
    isProtected,
    problemsMessage,
    noLinkMessage,
    pendingStage,
    pendingSince,
    pendingSinceIsSubmission,
    expectedConfirmationDays,
    pendingVerdict,
    divergences,
    partners,
  } = props;
  const statusLine = STATUS_LINE[status];
  const statusTexts = Array.isArray(statusDetails.statusText) ? statusDetails.statusText : [statusDetails.statusText];
  // "No access" with the directory's own reasons: one line per reason (an array); the fallback sentence is a string
  const hasCuratedReasons = status === 'noAccess' && Array.isArray(statusDetails.statusText);
  const isOwnerTask = status === 'publishing' && pendingStage === 'ownerAction';
  const showReportProblem = status === 'noAccess' && !!props.onReportProblem;

  return (
    <div id={detailsId} className={styles.details} data-testid={'directory-row-details'}>
      {isOwnerTask && (
        <div className={styles.ownerTask} data-testid={'directory-row-owner-task'}>
          <CircleAlert className={styles.ownerTaskIcon} size={16} strokeWidth={2.25} aria-hidden={true} />
          <div className={styles.ownerTaskText}>
            <Text className={styles.ownerTaskTitle}>{'Confirm your listing'}</Text>
            <Text>{"The directory asks you to confirm this listing — check the directory's message"}</Text>
          </div>
        </div>
      )}

      {status === 'publishing' && (
        <DirectoryPhoneLine
          icon={statusLine.icon}
          tone={statusLine.tone}
          lead={isOwnerTask ? undefined : <Text>{statusTexts[0]}</Text>}
          testId={'directory-row-status-text'}
        >
          {pendingSince && (
            <Text replacements={{ date: pendingSince }}>
              {pendingSinceIsSubmission ? 'Submitted on %date%.' : 'Waiting since at least %date%.'}
            </Text>
          )}
          {expectedConfirmationDays !== undefined && (
            <Text replacements={{ count: expectedConfirmationDays }}>{'Publishing takes about %count% day(s).'}</Text>
          )}
        </DirectoryPhoneLine>
      )}

      {status === 'noAccess' && props.isDuplicateProvider && (
        <DirectoryPhoneLine icon={statusLine.icon} tone={statusLine.tone} testId={'directory-row-status-text'}>
          <Text>{"Listings can't be created because another service provider handles it."}</Text>
        </DirectoryPhoneLine>
      )}

      {status === 'noAccess' &&
        !props.isDuplicateProvider &&
        statusTexts.map((message, index) => {
          const solution = hasCuratedReasons
            ? statusDetails.errorSolutions?.find((curatedError) => curatedError.message === message)
            : undefined;
          return (
            <DirectoryPhoneLine
              key={message}
              icon={statusLine.icon}
              tone={statusLine.tone}
              lead={hasCuratedReasons ? <Text>{message}</Text> : undefined}
              testId={`directory-row-reason-${index}`}
            >
              {!hasCuratedReasons && <Text>{message}</Text>}
              {solution && (
                <>
                  <div className={styles.actionLead}>
                    <Text>{directoryErrorActionLead(solution.action)}</Text>
                  </div>
                  <Text translate={false}>{solution.solution}</Text>
                </>
              )}
            </DirectoryPhoneLine>
          );
        })}

      {status !== 'publishing' && status !== 'noAccess' && (
        <DirectoryPhoneLine icon={statusLine.icon} tone={statusLine.tone} testId={'directory-row-status-text'}>
          {statusTexts.map((text) => (
            <Text key={text}>{text}</Text>
          ))}
        </DirectoryPhoneLine>
      )}

      {(status === 'listed' || status === 'incomplete') && !!divergences?.length && (
        <DirectoryPhoneFields divergences={divergences} />
      )}

      {isProtected && (
        <DirectoryPhoneLine icon={ShieldCheck} tone={'ok'}>
          <Text>{'Your listing is being protected against being claimed by anyone else.'}</Text>
        </DirectoryPhoneLine>
      )}

      {!!problemsMessage && (
        <DirectoryPhoneLine icon={TriangleAlert} tone={'warn'}>
          <Text>{problemsMessage}</Text>
        </DirectoryPhoneLine>
      )}

      {!!noLinkMessage && (
        <DirectoryPhoneLine icon={Link2} tone={'neutral'}>
          <Text>{noLinkMessage}</Text>
        </DirectoryPhoneLine>
      )}

      {status === 'publishing' && pendingVerdict === 'onTrack' && (
        <DirectoryPhoneLine icon={Check} tone={'ok'}>
          <Text>{"The listing is on its way – you don't need to do anything."}</Text>
        </DirectoryPhoneLine>
      )}

      {status === 'publishing' && pendingVerdict === 'slow' && (
        <DirectoryPhoneLine icon={Clock} tone={'neutral'}>
          <Text>{'Taking longer than usual for this directory, still nothing to do'}</Text>
        </DirectoryPhoneLine>
      )}

      {status === 'publishing' && pendingVerdict === 'overdue' && (
        <DirectoryPhoneLine icon={Clock} tone={'warn'} textTone={'warn'}>
          <Text>{'Longer than usual — we will check with our sync partner'}</Text>
        </DirectoryPhoneLine>
      )}

      {!!lastCheck && (
        <DirectoryPhoneLine icon={Clock} tone={'neutral'} testId={'directory-row-last-check'}>
          <Text replacements={{ last_check_time: lastCheck }}>{'Last check: %last_check_time%'}</Text>
        </DirectoryPhoneLine>
      )}

      {!!link && (
        <div className={styles.textColumn}>
          {props.onOpenListing ? (
            <Button
              testId="directory-row-view-listing"
              type={ButtonTypes.default}
              size={ButtonSizes.large}
              icon={IconNames.newTab}
              iconPosition="right"
              className={styles.viewListing}
              onClick={props.onOpenListing}
            >
              View listing
            </Button>
          ) : (
            <Link href={link} target="_blank" newTabIcon testId="directory-row-view-listing">
              View listing
            </Link>
          )}
        </div>
      )}

      {showReportProblem && (
        <div className={styles.textColumn}>
          <Button
            testId={'directory-row-report-problem'}
            type={ButtonTypes.muted}
            size={ButtonSizes.large}
            icon={IconNames.message}
            iconPosition={'left'}
            onClick={props.onReportProblem}
          >
            {'Report a problem'}
          </Button>
        </div>
      )}

      {!!partners?.length && (
        <div className={styles.textColumn}>
          <DirectoryPhoneNetwork partners={partners} onOpen={props.onShowPartners} />
        </div>
      )}
    </div>
  );
};
