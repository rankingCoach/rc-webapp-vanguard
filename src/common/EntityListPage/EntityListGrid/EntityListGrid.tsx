import styles from './EntityListGrid.module.scss';
import { classNames } from '@helpers/classNames';
import React, { type ComponentType, type ReactNode } from 'react';

type EntityListGridProps<TItem> = {
  items: TItem[];
  getItemKey: (item: TItem) => string;
  CardComponent: ComponentType<{ item: TItem }>;
  /** Force a fixed number of equal columns (responsive: 2 cols ≤700px, 1 col ≤500px) — see EntityListConfig.gridColumns. */
  columns?: number;
  /** Cards for items the query result does not contain yet, placed before the items — see EntityListConfig.pendingItemCards. */
  pendingItemCards?: ReactNode;
};

export const EntityListGrid = <TItem,>(props: EntityListGridProps<TItem>) => {
  const { items, getItemKey, CardComponent, columns, pendingItemCards } = props;

  // The column count travels as a CSS var so the SCSS can step it down with media
  // queries (an inline `grid-template-columns` would override the breakpoints).
  const style = columns ? ({ '--entity-grid-columns': columns } as React.CSSProperties) : undefined;

  return (
    <div className={classNames(styles.grid, columns ? styles.gridFixedColumns : '')} style={style}>
      {pendingItemCards}
      {items.map((item) => (
        <CardComponent key={getItemKey(item)} item={item} />
      ))}
    </div>
  );
};
