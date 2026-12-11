import styles from './ReviewCardSkeleton.module.scss';
import { classNames } from '@helpers/classNames';
import { Skeleton, SkeletonTypes } from '@vanguard/Skeleton';
import React from 'react';

export interface ReviewCardSkeletonProps {
  /** Inside a SurfaceCard (cards layouts): the card provides the surface; no own frame or padding. */
  insideSurfaceCard?: boolean;
  testId?: string;
}

/**
 * Loading placeholder for {@link ReviewCard} — mirrors the card's frame + layout (avatar + author/subtitle header,
 * rating, message lines) so the loading state reads as a review card rather than a generic grey block.
 */
export const ReviewCardSkeleton = (props: ReviewCardSkeletonProps) => {
  const { insideSurfaceCard = false, testId } = props;

  return (
    <div className={classNames(styles.card, insideSurfaceCard && styles.insideSurfaceCard)} data-testid={testId}>
      <div className={styles.container}>
        <div className={styles.header}>
          <Skeleton
            type={SkeletonTypes.circle}
            width={insideSurfaceCard ? 48 : 40}
            height={insideSurfaceCard ? 48 : 40}
            className={insideSurfaceCard ? styles.avatar : undefined}
          />
          <div className={styles.sourceCol}>
            <Skeleton width={140} height={16} borderRadius={4} />
            <Skeleton width={180} height={12} borderRadius={4} />
          </div>
          <div className={styles.statusCol}>
            <Skeleton width={80} height={12} borderRadius={4} />
            <Skeleton width={56} height={20} borderRadius={10} />
          </div>
        </div>

        <Skeleton width={120} height={24} borderRadius={4} />

        <div className={styles.message}>
          <Skeleton width="100%" height={14} borderRadius={4} />
          <Skeleton width="100%" height={14} borderRadius={4} />
          <Skeleton width="100%" height={14} borderRadius={4} />
          <Skeleton width="70%" height={14} borderRadius={4} />
        </div>

        {insideSurfaceCard && <Skeleton width={96} height={48} borderRadius={4} />}
      </div>
    </div>
  );
};
