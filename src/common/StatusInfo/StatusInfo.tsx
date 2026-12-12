import styles from './StatusInfo.module.scss';
import { PermissionNotice } from '@common/PermissionNotice/PermissionNotice';
import { dFlex, dFlexColumn, gap1, mt1, mt3, pb3, pl2, pl3, pr2, pt8, w100 } from '@globalStyles';
import { classNames } from '@helpers/classNames';
import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
import { TriangleAlert } from 'lucide-react';
import { AnimatedConditional } from '@vanguard/AnimatedConditional/AnimatedConditional';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { Icon } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { StatusBadge, type StatusBadgeStatus } from '@vanguard/StatusBadge/StatusBadge';
import { Text, FontWeights, TextTypes, type LinkReplacements, type TextReplacements } from '@vanguard/Text/Text';
import { DisapprovalReasons } from './DisapprovalReasons/DisapprovalReasons';
import { GaStatusTag } from './GaStatusTag/GaStatusTag';

export interface StatusInfoProps {
  title: string;
  description: string;
  status: string;
  badgeStatus: StatusBadgeStatus;
  statusLabel: string;
  statusIcon?: IconNames;
  showSupportDetails?: boolean;
  onReadDisapprovalReason?: (reason: string) => void;
  description2?: string;
  replacements?: TextReplacements;
  links?: LinkReplacements;
  disapprovalReasons?: string[];
  loading?: boolean;
  button: string;
  formattedBudgetAmount?: string;
  showSecondButton?: boolean;
  secondButtonMessage?: string;
  buttonCta: () => void;
  secondButtonCta?: () => void;
  manageRights?: boolean;
  disabled?: boolean;
  overrideStatusText?: string;
  forceMobile?: boolean;
  /** When set, shows a warning that the requested status differs from the current one. */
  requestedStatus?: string;
  /** When true, the permission notice is hidden even if manageRights is false. */
  hidePermissionsNotice?: boolean;
  /**
   * Inside a page card (cards layouts): less top room for the big badge's glow (40px instead of 64px, on top of the
   * card's padding), and the badge's glow masks take the card's surface colour.
   */
  inCard?: boolean;
  /**
   * Google Ads overview and ad page: under the design language the status is one row (tag, texts, actions) inside the
   * caller's white card (SWP-56). Other callers keep the big badge.
   */
  statusRow?: boolean;
}

export const StatusInfo = (props: StatusInfoProps) => {
  const {
    title,
    description,
    description2,
    status,
    badgeStatus,
    statusLabel,
    statusIcon,
    showSupportDetails = false,
    onReadDisapprovalReason,
    replacements,
    links,
    disapprovalReasons,
    button,
    showSecondButton,
    secondButtonMessage,
    buttonCta,
    secondButtonCta,
    loading,
    formattedBudgetAmount,
    manageRights = true,
    disabled = false,
    overrideStatusText = undefined,
    forceMobile = false,
    requestedStatus,
    hidePermissionsNotice = false,
    inCard = false,
    statusRow = false,
  } = props;

  const hasDesignLanguage = useHasDesignLanguageAttribute();

  const showRequestedStatusWarning =
    !!requestedStatus && requestedStatus.toUpperCase() !== String(status).toUpperCase();

  const statusBadge = (
    <StatusBadge status={badgeStatus} text={overrideStatusText ?? statusLabel} icon={statusIcon} variant={'big'} />
  );

  // Design language (SWP-56 note 3): one row in the caller's white card: the flat state tag, the title 16 / 700 with
  // its sentence and the requested-status line, the server's actions at the right (tinted while the campaign runs,
  // the main action otherwise; two stack). Texts and actions stay the server's.
  if (statusRow && hasDesignLanguage) {
    const showActions = !loading && manageRights && status != 'DISAPPROVED' && !showRequestedStatusWarning;
    return (
      <div className={styles.dlRow} data-testid={'ga-status-card'}>
        <div className={styles.dlTag}>
          <GaStatusTag badgeStatus={badgeStatus} text={overrideStatusText ?? statusLabel} testId={'ga-status-tag'} />
        </div>
        <div className={styles.dlTexts}>
          <Text className={styles.dlTitle} replacements={replacements}>
            {title}
          </Text>
          {disapprovalReasons && disapprovalReasons.length > 0 && (
            <DisapprovalReasons disapprovalReasons={disapprovalReasons} onReadReason={onReadDisapprovalReason} />
          )}
          <Text
            className={styles.dlSentence}
            replacements={{
              amount: formattedBudgetAmount,
            }}
          >
            {description}
          </Text>
          {showRequestedStatusWarning && (
            <div className={styles.dlRequested}>
              <TriangleAlert size={14} strokeWidth={2} aria-hidden={true} />
              <Text>
                {requestedStatus?.toUpperCase() === 'PAUSED'
                  ? 'You have requested to pause the campaign!'
                  : 'You have requested to activate the campaign!'}
              </Text>
            </div>
          )}
          {showSupportDetails && !!description2 && (
            <Text className={styles.dlSentence} replacements={replacements} links={links}>
              {description2}
            </Text>
          )}
          {!manageRights && !hidePermissionsNotice && <PermissionNotice />}
        </div>
        {showActions && (!!button || showSecondButton) && (
          <div className={styles.dlActions}>
            {!!button && button.length > 0 && (
              <Button
                disabled={disabled}
                onClick={buttonCta}
                type={status === 'ACTIVE' ? ButtonTypes.muted : ButtonTypes.primary}
                size={ButtonSizes.large}
                icon={status === 'ACTIVE' ? IconNames.pause : undefined}
                textWrap={'no-wrap'}
                uppercase={false}
                testId={'ga-status-action-0'}
              >
                {button}
              </Button>
            )}
            {showSecondButton && (
              <Button
                disabled={disabled}
                onClick={secondButtonCta}
                type={ButtonTypes.muted}
                size={ButtonSizes.large}
                textWrap={'no-wrap'}
                uppercase={false}
                testId={'ga-status-action-1'}
              >
                {secondButtonMessage ?? ''}
              </Button>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <ComponentContainer>
      <div
        className={classNames(
          styles.statusInfoContainer,
          inCard ? styles.inCardTop : pt8,
          pb3,
          forceMobile ? styles.forceMobile : undefined,
        )}
      >
        {/* Existing status badge - shows CURRENT status, not requested */}
        {inCard ? <div className={styles.badgeInCard}>{statusBadge}</div> : statusBadge}

        <div className={classNames(styles.statusDetails)}>
          <div className={classNames(styles.description, pl2, pr2, w100)}>
            <Text fontWeight={FontWeights.medium} replacements={replacements}>
              {title}
            </Text>
            <AnimatedConditional condition={disapprovalReasons?.length != 0} className={classNames(pl3)}>
              <DisapprovalReasons disapprovalReasons={disapprovalReasons} onReadReason={onReadDisapprovalReason} />
            </AnimatedConditional>
            <Text
              type={TextTypes.textHelp}
              fontWeight={FontWeights.regular}
              replacements={{
                amount: formattedBudgetAmount,
              }}
            >
              {description}
            </Text>
            <AnimatedConditional condition={showRequestedStatusWarning}>
              <div className={classNames(styles.requestedStatusWarning, mt1)}>
                <Icon className={styles.warningIcon} color={'var(--w500)'}>
                  {IconNames.warning}
                </Icon>
                <Text type={TextTypes.textHelp} fontWeight={FontWeights.bold}>
                  {requestedStatus?.toUpperCase() === 'PAUSED'
                    ? 'You have requested to pause the campaign!'
                    : 'You have requested to activate the campaign!'}
                </Text>
              </div>
            </AnimatedConditional>
            <AnimatedConditional condition={showSupportDetails && !!description2}>
              <Text
                type={TextTypes.textHelp}
                fontWeight={FontWeights.regular}
                replacements={replacements}
                links={links}
              >
                {description2}
              </Text>
            </AnimatedConditional>
            <AnimatedConditional className={mt3} condition={!manageRights && !hidePermissionsNotice}>
              <PermissionNotice />
            </AnimatedConditional>
          </div>

          <div className={classNames(dFlex, dFlexColumn, gap1)}>
            <AnimatedConditional
              condition={!loading && manageRights && status != 'DISAPPROVED' && !showRequestedStatusWarning}
            >
              <AnimatedConditional condition={!!button && button.length > 0}>
                <Button
                  disabled={disabled}
                  onClick={buttonCta}
                  {...(status === 'ACTIVE'
                    ? ({ type: ButtonTypes.muted, size: ButtonSizes.extraLarge } as const)
                    : ({ type: ButtonTypes.primary, size: ButtonSizes.extraLarge } as const))}
                  textWrap={'no-wrap'}
                  uppercase={false}
                  className={w100}
                >
                  {button}
                </Button>
              </AnimatedConditional>
              <AnimatedConditional condition={showSecondButton} className={mt1}>
                <Button
                  disabled={disabled}
                  onClick={secondButtonCta}
                  type={ButtonTypes.muted}
                  size={ButtonSizes.extraLarge}
                  textWrap={'no-wrap'}
                  uppercase={false}
                >
                  {secondButtonMessage}
                </Button>
              </AnimatedConditional>
            </AnimatedConditional>
          </div>
        </div>
      </div>
    </ComponentContainer>
  );
};
