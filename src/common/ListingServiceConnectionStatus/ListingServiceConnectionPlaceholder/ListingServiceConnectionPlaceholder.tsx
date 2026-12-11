import { classNames } from '@helpers/classNames';
import { Skeleton, SkeletonTypes } from '@vanguard/Skeleton/Skeleton';
import React from 'react';

import styles from './ListingServiceConnectionPlaceholder.module.scss';

export interface ListingServiceConnectionPlaceholderProps {}

export const ListingServiceConnectionPlaceholder = (_props: ListingServiceConnectionPlaceholderProps) => {
  return (
    <div data-slot={'listing-service-connection-placeholder'} className={classNames(styles.title)}>
      <Skeleton type={SkeletonTypes.circle} style={{ width: 48, height: 48 }} />
      <div className={classNames(styles.text)}>
        <Skeleton type={SkeletonTypes.fill} style={{ width: 200, height: 18, borderRadius: 10 }} color={'dark'} />
        <Skeleton type={SkeletonTypes.fill} style={{ width: 160, height: 8, borderRadius: 10 }} />
      </div>
    </div>
  );
};
