import React from 'react';
import { Skeleton, SkeletonTypes } from '@vanguard/Skeleton/Skeleton';
import { dFlex, mr2, mt2 } from '@globalStyles';
import { classNames } from '@helpers/classNames';
import styles from './PresenceInsightsBodyPlaceholder.module.scss';

export const PresenceInsightsBodyPlaceholder = () => {
  return (
    <div className={styles.bodyPlaceholder}>
      <div className={classNames(dFlex, mt2)}>
        <Skeleton type={SkeletonTypes.fill} style={{ height: '200px' }} className={classNames(mr2)} />
        <Skeleton type={SkeletonTypes.fill} style={{ height: '200px' }} className={classNames(mr2)} />
        <Skeleton type={SkeletonTypes.fill} style={{ height: '200px' }} className={classNames('')} />
      </div>
      <Skeleton type={SkeletonTypes.fill} style={{ height: '350px', width: 'auto' }} className={classNames(mt2)} />
    </div>
  );
};
