import { DashboardCard } from '@common/DashboardCard/DashboardCard';
import { Skeleton, SkeletonTypes } from '@vanguard/Skeleton/Skeleton';
import React from 'react';

import styles from '../ListingUpsellDashboardCard.module.scss';

export type ListingUpsellDashboardCardPlaceholderProps = {
  donutPlaceholder?: React.ReactNode;
};

export const ListingUpsellDashboardCardPlaceholder = (props: ListingUpsellDashboardCardPlaceholderProps) => {
  const { donutPlaceholder } = props;

  return (
    <DashboardCard noPadding={true}>
      <div className={styles.container}>
        <div className={styles.row}>
          <div className={styles.textContainer}>
            <Skeleton
              type={SkeletonTypes.fill}
              style={{ maxWidth: 300, height: 28, width: '100%', borderRadius: 10 }}
              color={'dark'}
            />
            <div>
              <Skeleton
                type={SkeletonTypes.fill}
                style={{ maxWidth: 700, height: 18, width: '100%', borderRadius: 10, marginBottom: 4 }}
              />
              <Skeleton type={SkeletonTypes.fill} style={{ maxWidth: 150, height: 18, width: '100%', borderRadius: 10 }} />
            </div>
          </div>

          {donutPlaceholder}
        </div>
      </div>
    </DashboardCard>
  );
};
