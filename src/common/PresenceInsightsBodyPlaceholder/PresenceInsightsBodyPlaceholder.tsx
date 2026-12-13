import React from 'react';
import { Skeleton, SkeletonTypes } from '@vanguard/Skeleton/Skeleton';
import { classNames } from '@helpers/classNames';
import styles from './PresenceInsightsBodyPlaceholder.module.scss';

export const PresenceInsightsBodyPlaceholder = () => {
  return (
    <div className={styles.bodyPlaceholder}>
      <div className={styles.summaryRow}>
        <Skeleton type={SkeletonTypes.fill} style={{ height: '200px' }} className={styles.summaryCard} />
        <Skeleton type={SkeletonTypes.fill} style={{ height: '200px' }} className={styles.summaryCard} />
        <Skeleton type={SkeletonTypes.fill} style={{ height: '200px' }} className={classNames('')} />
      </div>
      <Skeleton type={SkeletonTypes.fill} style={{ height: '350px', width: 'auto' }} className={styles.detailsCard} />
    </div>
  );
};
