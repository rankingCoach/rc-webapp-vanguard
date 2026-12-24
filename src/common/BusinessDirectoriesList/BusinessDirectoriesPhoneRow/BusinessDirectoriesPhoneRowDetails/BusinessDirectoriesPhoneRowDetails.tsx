import styles from './BusinessDirectoriesPhoneRowDetails.module.scss';
import { TEXT_INK, TEXT_INK_LIGHT } from '@helpers/text-ink';
import type { LucideIcon } from 'lucide-react';
import { Check, CircleAlert, Clock, Link2, RefreshCw, ShieldCheck, TriangleAlert, X } from 'lucide-react';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { IconNames } from '@vanguard/Icon/IconNames';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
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
            <Text type={TextTypes.textHelp} fontWeight={FontWeights.bold} color={TEXT_INK}>
              {'Confirm your listing'}
            </Text>
            <Text type={TextTypes.textCaption} color={TEXT_INK_LIGHT}>
              {"The directory asks you to confirm this listing — check the directory's message"}
            </Text>
          </div>
        </div>
      )}

      {status === 'publishing' && (
        <DirectoryPhoneLine
          icon={statusLine.icon}
          tone={statusLine.tone}
          lead={
            isOwnerTask ? undefined : (
              <Text type={TextTypes.textCaption} fontWeight={FontWeights.bold} color={TEXT_INK}>
                {statusTexts[0]}
              </Text>
            )
          }
          testId={'directory-row-status-text'}
        >
          {pendingSince && (
            <Text type={TextTypes.textCaption} color={TEXT_INK_LIGHT} replacements={{ date: pendingSince }}>
              {pendingSinceIsSubmission ? 'Submitted on %date%.' : 'Waiting since at least %date%.'}
            </Text>
          )}
          {expectedConfirmationDays !== undefined && (
            <Text
              type={TextTypes.textCaption}
              color={TEXT_INK_LIGHT}
              replacements={{ count: expectedConfirmationDays }}
            >
              {'Publishing takes about %count% day(s).'}
            </Text>
          )}
        </DirectoryPhoneLine>
      )}

      {status === 'noAccess' && props.isDuplicateProvider && (
        <DirectoryPhoneLine icon={statusLine.icon} tone={statusLine.tone} testId={'directory-row-status-text'}>
          <Text type={TextTypes.textCaption} color={TEXT_INK_LIGHT}>
            {"Listings can't be created because another service provider handles it."}
          </Text>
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
              lead={
                hasCuratedReasons ? (
                  <Text type={TextTypes.textCaption} fontWeight={FontWeights.bold} color={TEXT_INK}>
                    {message}
                  </Text>
                ) : undefined
              }
              testId={`directory-row-reason-${index}`}
            >
              {!hasCuratedReasons && (
                <Text type={TextTypes.textCaption} color={TEXT_INK_LIGHT}>
                  {message}
                </Text>
              )}
              {solution && (
                <>
                  <Text type={TextTypes.textCaption} color={TEXT_INK}>
                    {directoryErrorActionLead(solution.action)}
                  </Text>
                  <Text type={TextTypes.textCaption} color={TEXT_INK_LIGHT} translate={false}>
                    {solution.solution}
                  </Text>
                </>
              )}
            </DirectoryPhoneLine>
          );
        })}

      {status !== 'publishing' && status !== 'noAccess' && (
        <DirectoryPhoneLine icon={statusLine.icon} tone={statusLine.tone} testId={'directory-row-status-text'}>
          {statusTexts.map((text) => (
            <Text type={TextTypes.textCaption} color={TEXT_INK_LIGHT} key={text}>
              {text}
            </Text>
          ))}
        </DirectoryPhoneLine>
      )}

      {(status === 'listed' || status === 'incomplete') && !!divergences?.length && (
        <DirectoryPhoneFields divergences={divergences} />
      )}

      {isProtected && (
        <DirectoryPhoneLine icon={ShieldCheck} tone={'ok'}>
          <Text type={TextTypes.textCaption} color={TEXT_INK_LIGHT}>
            {'Your listing is being protected against being claimed by anyone else.'}
          </Text>
        </DirectoryPhoneLine>
      )}

      {!!problemsMessage && (
        <DirectoryPhoneLine icon={TriangleAlert} tone={'warn'}>
          <Text type={TextTypes.textCaption} color={TEXT_INK_LIGHT}>
            {problemsMessage}
          </Text>
        </DirectoryPhoneLine>
      )}

      {!!noLinkMessage && (
        <DirectoryPhoneLine icon={Link2} tone={'neutral'}>
          <Text type={TextTypes.textCaption} color={TEXT_INK_LIGHT}>
            {noLinkMessage}
          </Text>
        </DirectoryPhoneLine>
      )}

      {status === 'publishing' && pendingVerdict === 'onTrack' && (
        <DirectoryPhoneLine icon={Check} tone={'ok'}>
          <Text type={TextTypes.textCaption} color={TEXT_INK_LIGHT}>
            {"The listing is on its way – you don't need to do anything."}
          </Text>
        </DirectoryPhoneLine>
      )}

      {status === 'publishing' && pendingVerdict === 'slow' && (
        <DirectoryPhoneLine icon={Clock} tone={'neutral'}>
          <Text type={TextTypes.textCaption} color={TEXT_INK_LIGHT}>
            {'Taking longer than usual for this directory, still nothing to do'}
          </Text>
        </DirectoryPhoneLine>
      )}

      {status === 'publishing' && pendingVerdict === 'overdue' && (
        <DirectoryPhoneLine icon={Clock} tone={'warn'}>
          <Text type={TextTypes.textCaption} color={TEXT_INK_LIGHT}>
            {'Longer than usual — we will check with our sync partner'}
          </Text>
        </DirectoryPhoneLine>
      )}

      {!!lastCheck && (
        <DirectoryPhoneLine icon={Clock} tone={'neutral'} testId={'directory-row-last-check'}>
          <Text type={TextTypes.textCaption} color={TEXT_INK_LIGHT} replacements={{ last_check_time: lastCheck }}>
            {'Last check: %last_check_time%'}
          </Text>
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
              fontWeight={FontWeights.bold}
              color="var(--p500, var(--vgk-role-accent-fallback, light-dark(#006a85, #358cff)))"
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
