import styles from './AiVisibilityOverallSurface.module.scss';
import { AdoGlyph } from '@common/AdoGlyph/AdoGlyph';
import { translationService } from '@services/translation.service';
import { Icon, IconSize } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Popover } from '@vanguard/Popover/Popover';
import { Text, FontWeights, TextTypes } from '@vanguard/Text/Text';
import type { AuditDisplayTime, AuditScheduleState } from '../types';
import { AiVisibilityLevelPill } from './AiVisibilityLevelPill/AiVisibilityLevelPill';
import { AiVisibilitySurfaceActions } from './AiVisibilitySurfaceActions/AiVisibilitySurfaceActions';
import { AiVisibilitySurfaceTile } from './AiVisibilitySurfaceTile/AiVisibilitySurfaceTile';

const INFO_MESSAGE = 'Learn how AI Visibility works and how this score is interpreted.';

export interface AiVisibilityOverallSurfaceProps {
  description: string;
  /** The final overall score, for the level pill; null when the audit carries no overall score. */
  score: number | null;
  /** The score while it counts up to `score`. */
  animatedScore: number;
  totalSources: number;
  totalMentions: number;
  enginesCount: number;
  areasCount: number;
  singleModelName: string;
  lastAnalysis?: AuditDisplayTime | null;
  infoLabel?: string;
  auditState: AuditScheduleState;
  isAuditingWithExistingAudit: boolean;
  isRunAuditDisabled: boolean;
  onRunAudit: () => void;
  onInfoClick: () => void;
}

/**
 * The AI visibility header (GST-24A, GST-24D): ADO's surface, built like the recommended
 * card of /ado (GST-15). The surface never changes colour with the score; the level shows only in the white pill.
 */
export const AiVisibilityOverallSurface = (props: AiVisibilityOverallSurfaceProps) => {
  const {
    description,
    score,
    animatedScore,
    totalSources,
    totalMentions,
    enginesCount,
    areasCount,
    singleModelName,
    lastAnalysis,
    infoLabel = translationService.get(INFO_MESSAGE).value,
    auditState,
    isAuditingWithExistingAudit,
    isRunAuditDisabled,
    onRunAudit,
    onInfoClick,
  } = props;
  const hasTiles = totalSources > 0 || totalMentions > 0;

  return (
    <section className={styles.surface} data-testid="ai-visibility-overall-card">
      <div className={styles.main}>
        {lastAnalysis && (
          <div className={styles.eyebrow} title={lastAnalysis.absoluteTitle}>
            <AdoGlyph size={14} />
            <Text
              type={TextTypes.textCaption}
              fontWeight={FontWeights.bold}
              color="inherit"
              uppercase
              replacements={{ time: lastAnalysis.text }}
              testId="ai-visibility-overall-last-analysis"
            >
              {'Last analysis: %time%'}
            </Text>
          </div>
        )}
        <div className={styles.titleRow}>
          <Text type={TextTypes.textIntro} fontWeight={FontWeights.bold} color="inherit">
            {'Overall AI Visibility'}
          </Text>
          <Popover message={INFO_MESSAGE} position={'top'} maxWidth={'240px'}>
            <button
              type="button"
              className={styles.info}
              aria-label={infoLabel}
              onClick={onInfoClick}
              data-testid="ai-visibility-overall-info"
            >
              <Icon type={IconSize.small} color="currentColor">
                {IconNames.info}
              </Icon>
            </button>
          </Popover>
        </div>
        {description && (
          <Text
            type={TextTypes.text}
            color="inherit"
            translate={false}
            className={styles.verdict}
            testId="ai-visibility-overall-verdict"
          >
            {description}
          </Text>
        )}
        {enginesCount === 1 && (
          <Text
            type={TextTypes.textHelp}
            color="--overall-quiet-ink"
            className={styles.basis}
            replacements={{ areas: String(areasCount), model: singleModelName }}
          >
            {'Based on %areas% visibility areas only from %model%.'}
          </Text>
        )}
        {enginesCount > 1 && (
          <Text
            type={TextTypes.textHelp}
            color="--overall-quiet-ink"
            className={styles.basis}
            replacements={{ enginesCount: String(enginesCount) }}
          >
            {'Based on 4 visibility areas across %enginesCount% AI models'}
          </Text>
        )}
        <AiVisibilitySurfaceActions
          auditState={auditState}
          isAuditingWithExistingAudit={isAuditingWithExistingAudit}
          isRunAuditDisabled={isRunAuditDisabled}
          onRunAudit={onRunAudit}
        />
      </div>
      <div className={styles.side}>
        <div className={styles.scoreRow}>
          {/* an image with a name, so the display type's h1 is no heading of the page */}
          <span
            className={styles.score}
            role="img"
            aria-label={score === null ? '–' : `${score}/100`}
            data-testid="ai-visibility-overall-score"
          >
            <Text
              type={TextTypes.display1}
              fontWeight={FontWeights.bold}
              color={score === null ? '--overall-quiet-ink' : 'inherit'}
              translate={false}
              display="inline"
            >
              {score === null ? '–' : animatedScore}
            </Text>
            {score !== null && (
              <Text
                type={TextTypes.heading4}
                fontWeight={FontWeights.bold}
                color="--overall-quiet-ink"
                translate={false}
                display="inline"
              >
                {'/100'}
              </Text>
            )}
          </span>
          {score !== null && (
            <span className={styles.pillSlot}>
              <AiVisibilityLevelPill score={score} testId="ai-visibility-overall-level" />
            </span>
          )}
        </div>
        {hasTiles && (
          <div className={styles.tiles}>
            {totalSources > 0 && (
              <AiVisibilitySurfaceTile
                label={'Total sources'}
                icon={IconNames.language}
                value={totalSources}
                testId="ai-visibility-overall-sources"
              />
            )}
            {totalMentions > 0 && (
              <AiVisibilitySurfaceTile
                label={'Total mentions'}
                icon={IconNames.message}
                value={totalMentions}
                testId="ai-visibility-overall-mentions"
              />
            )}
          </div>
        )}
      </div>
    </section>
  );
};
