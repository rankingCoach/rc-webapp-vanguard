import type { OpeningHoursType } from '@common/OpeningTimes/OpeningTimes';
import type { IconNames } from '@vanguard/Icon/IconNames';
import type { StatusBadgeStatus } from '@vanguard/StatusBadge/StatusBadge';

export type BusinessDirectoryStatus = 'listed' | 'notListed' | 'incomplete' | 'noAccess' | 'publishing' | 'published';

export type DirectoryErrorAction = 'FIX_PROFILE_DATA' | 'CLAIM_AT_DIRECTORY' | 'NOT_SUPPORTED' | 'WAIT' | 'NONE';

export interface NetworkPartners {
  alias: string;
  name: string;
  icon: string;
}

export interface BusinessDirectoriesDivergenceType {
  fieldReadable: string;
  inSync: boolean;
  theirValue?: string | OpeningHoursType | null;
}

export interface StatusDetails {
  statusText: string | string[];
  statusBadgeStatus: StatusBadgeStatus;
  readableStatus: string;
  iconColor: string;
  iconCircleColor: string;
  statusTextIcon: IconNames;
  errorSolutions?: readonly { solution?: string; action: DirectoryErrorAction }[];
}

export interface DirectoriesListCardProps {
  name: string;
  icon: string;
  status: BusinessDirectoryStatus;
  statusDetails: StatusDetails;
  link?: string;
  isDuplicateProvider?: boolean;
  pendingStage?: 'directory' | 'syncService' | 'ownerAction';
  pendingSince?: string;
  pendingSinceIsSubmission?: boolean;
  expectedConfirmationDays?: number;
  pendingVerdict?: 'onTrack' | 'slow' | 'overdue' | 'unknown';
  publishDelay?: string;
  noLinkMessage?: string;
  problemsMessage?: string;
  isProtected?: boolean;
  lastCheck?: string;
  partners?: readonly NetworkPartners[];
  divergences?: readonly BusinessDirectoriesDivergenceType[];
  onOpenListing?: () => void;
  onReportProblem?: () => void;
  onShowPartners?: () => void;
}
