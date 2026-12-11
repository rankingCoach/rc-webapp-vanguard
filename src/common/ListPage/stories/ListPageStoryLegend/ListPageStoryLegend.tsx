// rc-webapp's planner calendar legend, copied for the ListPage stories (the planner stays in rc-webapp).

import styles from './ListPageStoryLegend.module.scss';
import { classNames } from '@helpers/classNames';
import { Text } from '@vanguard/Text/Text';
import React from 'react';

export type ListPageStoryLegendProps = {
  size?: 'small' | 'large';
};
export const ListPageStoryLegend = (props: ListPageStoryLegendProps) => {
  const { size } = props;
  return (
    <div className={classNames(styles.legendContainer, size === 'small' ? styles.legendSmall : undefined)}>
      <div className={styles.legendItem}>
        <span className={styles.postDot} />
        <Text>Posts</Text>
      </div>
      <div className={styles.legendItem}>
        <span className={styles.eventDot} />
        <Text>Events</Text>
      </div>
      <div className={styles.legendItem}>
        <span className={styles.boostDot} />
        <Text>Boosts</Text>
      </div>
      <div className={styles.legendItem}>
        <span className={styles.draftDot} />
        <Text>Drafts</Text>
      </div>
    </div>
  );
};
