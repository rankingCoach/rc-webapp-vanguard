import { AiVisibilityOverallSurface } from './AiVisibilityOverallSurface/AiVisibilityOverallSurface';
import type { AuditScheduleState, AuditDisplayTime } from './types';

export type AiVisibilityOverallCardProps = {
  description: string;
  percentage: number;
  /** False when the audit carries no overall score (`percentage` then reads 0). Defaults to true. */
  hasScore?: boolean;
  animatedPercentage?: number;
  /** @deprecated No longer has an effect: the card takes the theme's agent surface. */
  classicBackground?: string;
  /** The time of the last audit, shown above the title. */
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
  /** @deprecated No longer has an effect: pass `lastAnalysis`. */
  lastAuditedAt?: string;
  isAuditingWithExistingAudit: boolean;
  onInfoClick: () => void;
};

export const AiVisibilityOverallCard = ({
  description,
  percentage,
  hasScore = true,
  animatedPercentage = percentage,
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
  isAuditingWithExistingAudit,
  onInfoClick,
}: AiVisibilityOverallCardProps) => {
  const isRunAuditDisabled = auditState.kind === 'cooldown' || isAuditingWithExistingAudit || isTriggeringAudit;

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
};
