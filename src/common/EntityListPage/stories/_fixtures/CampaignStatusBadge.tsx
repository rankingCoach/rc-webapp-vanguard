import { StatusBadge } from '@vanguard/StatusBadge/StatusBadge';
import React from 'react';
import type { CampaignStatus } from './campaign.types';

const STATUS_TO_BADGE: Record<CampaignStatus, { status: 'success' | 'warning' | 'danger' | 'neutral'; text: string }> =
  {
    ACTIVE: { status: 'success', text: 'Active' },
    PAUSED: { status: 'warning', text: 'Paused' },
    DRAFT: { status: 'neutral', text: 'Draft' },
    ARCHIVED: { status: 'neutral', text: 'Archived' },
    ERROR: { status: 'danger', text: 'Error' },
  };

export const CampaignStatusBadge = ({ status }: { status: CampaignStatus }) => {
  const badge = STATUS_TO_BADGE[status];
  return <StatusBadge hideIcon={true} status={badge.status} text={badge.text} variant="small" />;
};
