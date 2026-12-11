import { classNames } from '@helpers/classNames';
import { Skeleton, SkeletonTypes } from '@vanguard/Skeleton/Skeleton';
import styles from './MediaCardSkeleton.module.scss';

export interface MediaCardSkeletonProps {
  surface?: 'elevated' | 'flat';
}

/** Reserves the card's square image and caption while its media loads. */
export const MediaCardSkeleton = ({ surface = 'elevated' }: MediaCardSkeletonProps) => (
  <div className={classNames(styles.card, surface === 'flat' && styles.cardFlat)}>
    <div className={styles.imageWrap}>
      <Skeleton type={SkeletonTypes.fill} height="100%" />
    </div>
    <div className={styles.content}>
      <Skeleton height={14} width="70%" borderRadius={4} />
    </div>
  </div>
);
