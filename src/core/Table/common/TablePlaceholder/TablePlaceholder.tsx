import styles from './TablePlaceholder.module.scss';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { Skeleton, SkeletonTypes } from '@vanguard/Skeleton/Skeleton';
import React from 'react';

export interface TablePlaceholderProps {}

export const TablePlaceholder = (props: TablePlaceholderProps) => {
  const {} = props;

  return (
    <ComponentContainer data-slot={'table-placeholder'} className={styles.placeholder}>
      <div data-slot={'table-placeholder-content'} className={styles.content}>
        <Skeleton
          type={SkeletonTypes.fill}
          style={{ height: '128px', minWidth: 'calc(33.33% - 16px)', width: 'auto' }}
          className={styles.item}
        />
        <Skeleton
          type={SkeletonTypes.fill}
          style={{ height: '128px', minWidth: 'calc(33.33% - 16px)', width: 'auto' }}
          className={styles.item}
        />
        <Skeleton
          type={SkeletonTypes.fill}
          style={{ height: '128px', minWidth: '33.33%', width: 'auto' }}
          className={''}
        />
      </div>
    </ComponentContainer>
  );
};

export const TableRowPlaceholder = (props: TablePlaceholderProps) => {
  const {} = props;

  return (
    <ComponentContainer data-slot={'table-row-placeholder'} className={styles.placeholder}>
      <div data-slot={'table-row-placeholder-content'} className={styles.content}>
        <Skeleton
          type={SkeletonTypes.fill}
          style={{ height: '128px', minWidth: '100%', width: '1000px' }}
          className={styles.item}
        />
      </div>
    </ComponentContainer>
  );
};
