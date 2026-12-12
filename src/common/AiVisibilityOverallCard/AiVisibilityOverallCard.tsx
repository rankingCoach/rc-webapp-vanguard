import styles from './AiVisibilityOverallCard.module.scss';
import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
import { translationService } from '@services/translation.service';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { Icon, IconSize } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Popover } from '@vanguard/Popover/Popover';
import { RelativeTime } from '@vanguard/RelativeTime/RelativeTime';
import { Render } from '@vanguard/Render/Render';
import { Text, FontWeights, TextTypes } from '@vanguard/Text/Text';
import { PercentageDisplay } from '@common/PercentageDisplay/PercentageDisplay';
import { AiVisibilityOverallSurface } from './AiVisibilityOverallSurface/AiVisibilityOverallSurface';
import { DotsChart } from './DotsChart/DotsChart';
import type { AuditScheduleState, AuditDisplayTime } from './types';

// Frequencies that have their own automatic-audit sentence below; anything else falls back to the
// frequency-less sentence.
const AUTOMATIC_AUDIT_FREQUENCIES_WITH_SENTENCE = ['DAILY', 'WEEKLY', 'BI_WEEKLY', 'MONTHLY'];

export type AiVisibilityOverallCardProps = {
  description: string;
  percentage: number;
  /** False when the audit carries no overall score (`percentage` then reads 0). Defaults to true. */
  hasScore?: boolean;
  animatedPercentage?: number;
  classicBackground?: string;
  lastAnalysis?: AuditDisplayTime | null;
  infoLabel?: string;
  auditState: AuditScheduleState;
  isTriggeringAudit?: boolean;
  onRunAudit: () => void;
  totalSources: number;
  totalMentions: number;
  enginesCount: number;
  areasCount: number;
  singleModelName: string;
  lastAuditedAt: string;
  isAuditingWithExistingAudit: boolean;
  onInfoClick: () => void;
};

export const AiVisibilityOverallCard = ({
  description,
  percentage,
  hasScore = true,
  animatedPercentage = percentage,
  classicBackground = 'var(--fn-bg-dark)',
  lastAnalysis,
  infoLabel,
  auditState,
  isTriggeringAudit = false,
  onRunAudit,
  totalSources,
  totalMentions,
  enginesCount,
  areasCount,
  singleModelName,
  lastAuditedAt,
  isAuditingWithExistingAudit,
  onInfoClick,
}: AiVisibilityOverallCardProps) => {
  const automaticAuditFrequency = auditState.kind === 'automatic' ? auditState.automaticAuditFrequency : '';
  // Under the design language the header is ADO's surface (GST-24A); markup and colours differ, so it is its own part.
  const designLanguage = useHasDesignLanguageAttribute();

  const isRunAuditDisabled = auditState.kind === 'cooldown' || isAuditingWithExistingAudit || isTriggeringAudit;

  if (designLanguage) {
    return (
      <AiVisibilityOverallSurface
        description={description}
        score={hasScore ? percentage : null}
        animatedScore={animatedPercentage}
        totalSources={totalSources}
        totalMentions={totalMentions}
        enginesCount={enginesCount}
        areasCount={areasCount}
        singleModelName={singleModelName}
        lastAnalysis={lastAnalysis}
        infoLabel={infoLabel}
        auditState={auditState}
        isAuditingWithExistingAudit={isAuditingWithExistingAudit}
        isRunAuditDisabled={isRunAuditDisabled}
        onRunAudit={onRunAudit}
        onInfoClick={onInfoClick}
      />
    );
  }

  return (
    <ComponentContainer className={styles.aiVisibilityOverallCard} style={{ background: classicBackground }}>
      <div className={styles.leftSide}>
        <div className={styles.upperContainer}>
          <div className={styles.titleContainer}>
            <Text fontWeight={FontWeights.bold} type={TextTypes.text} color="var(--overall-score-ink)">
              Overall AI Visibility
            </Text>
            <Popover
              message={'Learn how AI Visibility works and how this score is interpreted.'}
              position={'top'}
              maxWidth={'240px'}
            >
              <button
                type="button"
                className={styles.infoIcon}
                aria-label={infoLabel ?? translationService.get('See more about AI Visibility').value}
                onClick={onInfoClick}
              >
                <Icon color="var(--overall-score-ink)">{IconNames.info}</Icon>
              </button>
            </Popover>
          </div>
          <Text type={TextTypes.textHelp} color="var(--overall-score-ink)" translate={false}>
            {description}
          </Text>
        </div>
        <div className={styles.metadataContainer}>
          <div className={styles.lastAuditedAt}>
            <div className={`${styles.lastAuditedAtRow} ${styles.secondaryLine}`}>
              <Text type={TextTypes.textCaption} color="var(--overall-score-ink)">
                {auditState.kind === 'one-time' ? 'Audit created' : 'Last audit'}
              </Text>
              <RelativeTime type={TextTypes.textCaption} color="var(--overall-score-ink)">
                {lastAuditedAt}
              </RelativeTime>
            </div>

            <Render if={auditState.kind === 'cooldown'}>
              <div className={`${styles.lastAuditedAtRow} ${styles.secondaryLine}`}>
                <Text type={TextTypes.textCaption} color="var(--overall-score-ink)">
                  Next audit available
                </Text>
                <RelativeTime type={TextTypes.textCaption} color="var(--overall-score-ink)">
                  {auditState.kind === 'cooldown' ? auditState.nextAvailableAt : ''}
                </RelativeTime>
              </div>
            </Render>

            <Render if={enginesCount === 1}>
              <Text
                type={TextTypes.textCaption}
                color="var(--overall-score-ink)"
                replacements={{
                  areas: String(areasCount),
                  model: singleModelName,
                }}
              >
                Based on %areas% visibility areas only from %model%.
              </Text>
            </Render>
            <Render if={enginesCount > 1}>
              <Text
                type={TextTypes.textCaption}
                color="var(--overall-score-ink)"
                replacements={{ enginesCount: String(enginesCount) }}
              >
                Based on 4 visibility areas across %enginesCount% AI models
              </Text>
            </Render>

            <Render if={automaticAuditFrequency === 'DAILY'}>
              <Text type={TextTypes.textCaption} color="var(--overall-score-ink)">
                Your AI visibility is re-audited automatically every day.
              </Text>
            </Render>
            <Render if={automaticAuditFrequency === 'WEEKLY'}>
              <Text type={TextTypes.textCaption} color="var(--overall-score-ink)">
                Your AI visibility is re-audited automatically every week.
              </Text>
            </Render>
            <Render if={automaticAuditFrequency === 'BI_WEEKLY'}>
              <Text type={TextTypes.textCaption} color="var(--overall-score-ink)">
                Your AI visibility is re-audited automatically every two weeks.
              </Text>
            </Render>
            <Render if={automaticAuditFrequency === 'MONTHLY'}>
              <Text type={TextTypes.textCaption} color="var(--overall-score-ink)">
                Your AI visibility is re-audited automatically every month.
              </Text>
            </Render>
            <Render
              if={
                !!automaticAuditFrequency &&
                !AUTOMATIC_AUDIT_FREQUENCIES_WITH_SENTENCE.includes(automaticAuditFrequency)
              }
            >
              <Text type={TextTypes.textCaption} color="var(--overall-score-ink)">
                Your AI visibility is re-audited automatically.
              </Text>
            </Render>

            <Render if={auditState.kind === 'one-time'}>
              <Text type={TextTypes.textCaption} color="var(--overall-score-ink)">
                This is a one-time audit. Upgrade your subscription to unlock recurring audits.
              </Text>
              <Render if={auditState.kind === 'one-time' && auditState.hasUpgrades}>
                <Button
                  type={ButtonTypes.muted}
                  inverted
                  rounded
                  size={ButtonSizes.medium}
                  icon={IconNames.arrowRight}
                  iconPosition="right"
                  onClick={auditState.kind === 'one-time' ? auditState.onUpsell : undefined}
                  replacements={{
                    planName: auditState.kind === 'one-time' ? auditState.upgradePlanName : '',
                  }}
                  className={styles.scheduleButton}
                  testId="ai-visibility-overall-upgrade"
                >
                  Upgrade to %planName%
                </Button>
              </Render>
            </Render>

            <Render if={auditState.kind === 'available' || auditState.kind === 'cooldown'}>
              <Button
                type={ButtonTypes.muted}
                inverted
                rounded
                size={ButtonSizes.medium}
                icon={IconNames.refresh}
                iconPosition="right"
                disabled={isRunAuditDisabled}
                onClick={onRunAudit}
                className={styles.scheduleButton}
                testId="ai-visibility-overall-run-audit"
              >
                Run audit
              </Button>
            </Render>
          </div>
          <Render if={isAuditingWithExistingAudit}>
            <Text type={TextTypes.textCaption} color="var(--overall-score-ink)">
              A new audit is currently being generated
            </Text>
          </Render>
        </div>
      </div>
      <div className={styles.rightSide}>
        <DotsChart percentage={animatedPercentage}></DotsChart>
        <div className={styles.scoreStatsRow}>
          <div className={styles.scoreContainer}>
            <PercentageDisplay
              percentage={animatedPercentage}
              color="var(--overall-score-ink)"
              secondaryColor="rgba(var(--fn-bg-rgb), 0.3)"
              size="large"
            />
          </div>

          <div className={styles.statsContainer}>
            <Render if={!!totalSources}>
              <div className={styles.statItem}>
                <Text className={styles.statLabel} type={TextTypes.textCaption} color="var(--overall-score-ink)">
                  Total sources
                </Text>
                <div className={styles.statValue}>
                  <Icon type={IconSize.large} color="var(--overall-score-ink)">
                    {IconNames.language}
                  </Icon>
                  <Text
                    type={TextTypes.textIntro}
                    fontWeight={FontWeights.bold}
                    color="var(--overall-score-ink)"
                    translate={false}
                  >
                    {totalSources}
                  </Text>
                </div>
              </div>
            </Render>
            <Render if={!!totalMentions}>
              <div className={styles.statItem}>
                <Text className={styles.statLabel} type={TextTypes.textCaption} color="var(--overall-score-ink)">
                  Total mentions
                </Text>
                <div className={styles.statValue}>
                  <Icon type={IconSize.large} color="var(--overall-score-ink)">
                    {IconNames.message}
                  </Icon>
                  <Text
                    type={TextTypes.textIntro}
                    fontWeight={FontWeights.bold}
                    color="var(--overall-score-ink)"
                    translate={false}
                  >
                    {totalMentions}
                  </Text>
                </div>
              </div>
            </Render>
          </div>
        </div>
      </div>
    </ComponentContainer>
  );
};
