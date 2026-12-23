import cardStyles from '../ListPageCard.module.scss';
import styles from './ListPageCardsLoader.module.scss';
import { SurfaceCard } from '@common/SurfaceCard/SurfaceCard';
import { Skeleton, SkeletonTypes } from '@vanguard/Skeleton/Skeleton';
import React from 'react';

// Widths of the text lines under the avatar row, like Vanguard's ListLoader.
const TEXT_LINE_WIDTHS = ['88%', '62%', '77%', '48%', '77%'];

export interface ListPageCardsLoaderProps {
  loadersCount?: number;
}

/** Cards layout loader of a ListPage: Vanguard ListLoader's shapes, each item in its own rounded SurfaceCard. */
export const ListPageCardsLoader = (props: ListPageCardsLoaderProps) => {
  const { loadersCount = 2 } = props;

  return (
    <div className={styles.list} data-testid={'ListPageCardsLoader'}>
      {Array.from({ length: loadersCount }, (_, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: rc-webapp's keys; the list is static per filter
        <SurfaceCard padded className={cardStyles.card} key={index}>
          <div className={styles.item}>
            <div className={styles.avatarRow}>
              <Skeleton type={SkeletonTypes.circle} width={'40px'} height={'40px'} />
              <div className={styles.avatarTexts}>
                <Skeleton type={SkeletonTypes.rectangle} width={'208px'} height={'8px'} />
                <Skeleton type={SkeletonTypes.rectangle} width={'248px'} height={'8px'} />
              </div>
            </div>
            <div className={styles.textLines}>
              {TEXT_LINE_WIDTHS.map((width, lineIndex) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: rc-webapp's keys; the list is static per filter
                <Skeleton key={lineIndex} type={SkeletonTypes.rectangle} width={width} height={'8px'} />
              ))}
            </div>
          </div>
        </SurfaceCard>
      ))}
    </div>
  );
};
