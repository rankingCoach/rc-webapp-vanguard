import styles from './AiVisibilitySurfaceActions.module.scss';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Text, TextTypes } from '@vanguard/Text/Text';
import type { AuditScheduleState } from '../../types';

// The automatic re-audit sentence per frequency; any other frequency takes the frequency-less sentence.
const AUTOMATIC_AUDIT_SENTENCES: Record<string, string> = {
  DAILY: 'Your AI visibility is re-audited automatically every day.',
  WEEKLY: 'Your AI visibility is re-audited automatically every week.',
  BI_WEEKLY: 'Your AI visibility is re-audited automatically every two weeks.',
  MONTHLY: 'Your AI visibility is re-audited automatically every month.',
};
const AUTOMATIC_AUDIT_SENTENCE_WITHOUT_FREQUENCY = 'Your AI visibility is re-audited automatically.';

export interface AiVisibilitySurfaceActionsProps {
  auditState: AuditScheduleState;
  isAuditingWithExistingAudit: boolean;
  isRunAuditDisabled: boolean;
  onRunAudit: () => void;
}

/**
 * The header's action row (GST-24A note 6): the main action as a pill in `--agent-surface-action-bg / -fg`, the quiet
 * schedule sentence next to it. Which action and which sentence show follows the plan's audit schedule.
 */
export const AiVisibilitySurfaceActions = (props: AiVisibilitySurfaceActionsProps) => {
  const { auditState, isAuditingWithExistingAudit, isRunAuditDisabled, onRunAudit } = props;
  const canRunAudit = auditState.kind === 'available' || auditState.kind === 'cooldown';
  const canUpgrade = auditState.kind === 'one-time' && auditState.hasUpgrades;
  const nextAnalysis = auditState.kind === 'cooldown' && !isAuditingWithExistingAudit ? auditState.nextAnalysis : null;
  const automaticAuditSentence =
    auditState.kind === 'automatic'
      ? (AUTOMATIC_AUDIT_SENTENCES[auditState.automaticAuditFrequency] ?? AUTOMATIC_AUDIT_SENTENCE_WITHOUT_FREQUENCY)
      : '';
  const hasNotes =
    !!nextAnalysis || !!automaticAuditSentence || auditState.kind === 'one-time' || isAuditingWithExistingAudit;

  return (
    <div className={styles.actions}>
      {canRunAudit && (
        <Button
          type={ButtonTypes.muted}
          inverted
          rounded
          size={ButtonSizes.large}
          icon={IconNames.refresh}
          iconPosition="right"
          disabled={isRunAuditDisabled}
          onClick={onRunAudit}
          className={styles.mainAction}
          testId="ai-visibility-overall-run-audit"
        >
          Start analysis
        </Button>
      )}
      {canUpgrade && (
        <Button
          type={ButtonTypes.muted}
          inverted
          rounded
          size={ButtonSizes.large}
          icon={IconNames.arrowRight}
          iconPosition="right"
          onClick={auditState.onUpsell}
          replacements={{ planName: auditState.upgradePlanName }}
          className={styles.mainAction}
          testId="ai-visibility-overall-upgrade"
        >
          Upgrade to %planName%
        </Button>
      )}
      {hasNotes && (
        <div className={styles.notes} data-testid="ai-visibility-overall-schedule">
          {nextAnalysis && (
            <Text
              type={TextTypes.textCaption}
              color="inherit"
              className={styles.note}
              replacements={{ time: nextAnalysis.text }}
            >
              {'Next analysis available %time%'}
            </Text>
          )}
          {automaticAuditSentence && (
            <Text type={TextTypes.textCaption} color="inherit" className={styles.note}>
              {automaticAuditSentence}
            </Text>
          )}
          {auditState.kind === 'one-time' && (
            <Text type={TextTypes.textCaption} color="inherit" className={styles.note}>
              {'This is a one-time audit. Upgrade your subscription to unlock recurring audits.'}
            </Text>
          )}
          {isAuditingWithExistingAudit && (
            <Text type={TextTypes.textCaption} color="inherit" className={styles.note}>
              {'A new audit is currently being generated'}
            </Text>
          )}
        </div>
      )}
    </div>
  );
};
