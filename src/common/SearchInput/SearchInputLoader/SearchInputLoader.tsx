import styles from './SearchInputLoader.module.scss';
import { Icon, IconSize } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Skeleton, SkeletonTypes } from '@vanguard/Skeleton/Skeleton';
import React from 'react';

export interface SearchInputLoaderProps {}

export const SearchInputLoader = (props: SearchInputLoaderProps) => {
  const {} = props;

  return (
    <div data-slot="search-input-loader" className={styles.container}>
      <Icon type={IconSize.large} className={'loader-spinner'}>
        {IconNames.save}
      </Icon>
      <div className={styles.suggestion}>
        <Skeleton type={SkeletonTypes.circle} width={'24px'} height={'24px'} />
        <div className={styles.suggestionDetails}>
          <Skeleton type={SkeletonTypes.rectangle} width={'20%'} height={'16px'} style={{ borderRadius: 8 }} />
          <Skeleton type={SkeletonTypes.rectangle} width={'100%'} height={'12px'} style={{ borderRadius: 8 }} />
        </div>
      </div>
      <div className={styles.suggestion}>
        <Skeleton type={SkeletonTypes.circle} width={'24px'} height={'24px'} />
        <div className={styles.suggestionDetails}>
          <Skeleton type={SkeletonTypes.rectangle} width={'20%'} height={'16px'} style={{ borderRadius: 8 }} />
          <Skeleton type={SkeletonTypes.rectangle} width={'100%'} height={'12px'} style={{ borderRadius: 8 }} />
        </div>
      </div>
    </div>
  );
};
