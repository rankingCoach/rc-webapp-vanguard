import { classNames } from '@helpers/classNames';
import { Icon } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { StatusBadge } from '@vanguard/StatusBadge/StatusBadge';
import { FontWeights, Text, type TextReplacements, TextTypes } from '@vanguard/Text/Text';
import styles from './WebsiteBuildProgressSummary.module.scss';

export interface WebsiteBuildProgressStatus {
  tone: 'working' | 'attention' | 'done' | 'quiet';
  badge: string;
  text: string;
  replacements?: TextReplacements;
  context?: 'one' | 'other';
}

export interface WebsiteBuildProgressPhase {
  key: string;
  label: string;
  state: 'upcoming' | 'active' | 'done' | 'unknown';
}

export interface WebsiteBuildProgressPage {
  pageId: string;
  label: string;
  state: 'waiting' | 'queued' | 'writing' | 'done' | 'failed' | 'skipped' | 'needs_rewrite';
}

export interface WebsiteBuildProgressSummaryProps {
  status: WebsiteBuildProgressStatus;
  quality?: string | null;
  phases: readonly WebsiteBuildProgressPhase[];
  pages?: readonly WebsiteBuildProgressPage[] | null;
  showPhases?: boolean;
  showPages?: boolean;
  showStatus?: boolean;
}

const BADGE_STATUS: Record<WebsiteBuildProgressStatus["tone"], "publishing" | "warning" | "success" | "neutral"> = {
  working: "publishing",
  attention: "warning",
  done: "success",
  quiet: "neutral",
};

const PAGE_STATE_LABELS: Record<WebsiteBuildProgressPage["state"], string> = {
  waiting: "waiting",
  queued: "queued",
  writing: "writing",
  done: "done",
  failed: "failed",
  skipped: "skipped",
  needs_rewrite: "needs a rewrite",
};

/**
 * The shared body of the three website-build progress surfaces (plan `linked-work-progress-widget.md` §4): ONE
 * status line (badge + sentence, spinner while in flight), the five customer phases, and the page line once pages
 * exist. Purely presentational — the caller hydrates and polls.
 */
export const WebsiteBuildProgressSummary = (props: WebsiteBuildProgressSummaryProps) => {
  const { status, quality, phases, pages, showPhases = true, showPages = true, showStatus = true } = props;

  return (
    <div className={styles.summary} data-testid="website-build-progress-summary">
      {showStatus ? (
        <div className={styles.statusRow}>
          {/* Motion comes from the animated `publishing` badge — Vanguard's Loader is a full overlay and would cover the card. */}
          <StatusBadge status={BADGE_STATUS[status.tone]} text={status.badge} variant="small" />
          <Text
            type={TextTypes.text}
            fontWeight={FontWeights.medium}
            replacements={status.replacements}
            context={status.context}
          >
            {status.text}
          </Text>
        </div>
      ) : null}

      {showStatus && quality != null ? (
        <Text
          type={TextTypes.textCaption}
          color="var(--fn-fg-light, var(--website-build-muted-ink))"
          testId="website-build-progress-quality"
        >
          {quality}
        </Text>
      ) : null}

      {showPhases && phases.length > 0 ? (
        <div className={styles.phases} data-testid="website-build-progress-phases">
          {phases.map((phase) => (
            <span
              key={phase.key}
              className={classNames(
                styles.phase,
                phase.state === "active" && styles.phaseActive,
                phase.state === "done" && styles.phaseDone,
              )}
              data-phase-state={phase.state}
            >
              {phase.state === "done" ? (
                <Icon forceSize={12} color="var(--s500)">
                  {IconNames.check}
                </Icon>
              ) : phase.state === "active" ? (
                <Icon forceSize={12}>{IconNames.arrowRight}</Icon>
              ) : null}
              <Text type={TextTypes.textCaption}>{phase.label}</Text>
            </span>
          ))}
        </div>
      ) : null}

      {showPages && pages && pages.length > 0 ? (
        <div className={styles.pages} data-testid="website-build-progress-pages">
          {pages.map((page) => (
            <span key={page.pageId} className={styles.page} data-page-state={page.state}>
              {page.state === "done" ? (
                <Icon forceSize={12} color="var(--s500)">
                  {IconNames.check}
                </Icon>
              ) : page.state === "writing" ? (
                <span className={styles.writing}>
                  <Icon forceSize={12} color="var(--fn-fg)">
                    {IconNames.clock}
                  </Icon>
                </span>
              ) : page.state === "failed" || page.state === "needs_rewrite" ? (
                <Icon forceSize={12} color="var(--w500)">
                  {IconNames.warning}
                </Icon>
              ) : (
                <Icon forceSize={12} color="var(--fn-fg-lightest)">
                  {IconNames.clock}
                </Icon>
              )}
              <Text type={TextTypes.textCaption} color="var(--fn-fg-light, var(--website-build-muted-ink))" translate={false}>
                {page.label}
              </Text>
              {page.state !== "done" && page.state !== "writing" ? (
                <Text
                  type={TextTypes.textCaption}
                  color="light-dark(var(--fn-fg-lightest, var(--website-build-muted-ink)), var(--fn-fg-light, var(--website-build-muted-ink)))"
                >
                  {PAGE_STATE_LABELS[page.state]}
                </Text>
              ) : null}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
};
