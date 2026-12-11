import { ActionCardBody, ActionCardHeader } from '@vanguard/ActionCard';
import { ActionCard } from '@vanguard/ActionCard/ActionCard';
import { Skeleton, SkeletonTypes } from '@vanguard/Skeleton/Skeleton';
import React from 'react';

/**
 * Loading placeholder mirroring {@link CampaignCard}'s silhouette — used as the
 * grid `gridCardSkeleton` in the stories so the loading grid matches what lands.
 */
export const CampaignCardSkeleton = () => (
  <ActionCard>
    <ActionCardHeader>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <Skeleton type={SkeletonTypes.fill} height={18} width="60%" borderRadius={4} />
        <Skeleton type={SkeletonTypes.fill} height={12} width="40%" borderRadius={4} />
      </div>
    </ActionCardHeader>
    <ActionCardBody>
      <Skeleton type={SkeletonTypes.fill} height={80} borderRadius={4} />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 12 }}>
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} type={SkeletonTypes.fill} height={28} borderRadius={4} />
        ))}
      </div>
    </ActionCardBody>
  </ActionCard>
);
