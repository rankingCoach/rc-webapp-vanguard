import styles from './EntityListSkeleton.module.scss';
import { classNames } from '@helpers/classNames';
import { Skeleton, SkeletonTypes } from '@vanguard/Skeleton/Skeleton';
import React, { type ComponentType, type CSSProperties } from 'react';
import type { ColumnDef, DisplayMode } from '../types';

type EntityListSkeletonProps<TItem> = {
  displayMode: DisplayMode;
  columns: ColumnDef<TItem>[];
  hasGridCard: boolean;
  /** Card-shaped skeleton to repeat in grid mode; falls back to the generic text-line card. */
  gridCardSkeleton?: ComponentType;
  /** Mirror the real grid's fixed column count so the skeleton lays out identically (no shift on load). */
  gridColumns?: number;
  gridCount?: number;
  tableCount?: number;
  tableBreakpoint?: 'md' | 'lg';
};

export const EntityListSkeleton = <TItem,>(props: EntityListSkeletonProps<TItem>) => {
  const {
    displayMode,
    columns,
    hasGridCard,
    gridCardSkeleton: GridCardSkeleton,
    gridColumns,
    gridCount,
    tableCount = 8,
    tableBreakpoint = 'md',
  } = props;

  if (displayMode === 'grid' && hasGridCard) {
    // Fill ~3 rows of the real grid so the placeholder block matches what lands.
    const count = gridCount ?? (gridColumns ? gridColumns * 3 : 6);
    const wrapperStyle = gridColumns ? ({ '--entity-grid-columns': gridColumns } as CSSProperties) : undefined;

    return (
      <div className={classNames(styles.gridWrapper, gridColumns ? styles.gridWrapperFixed : '')} style={wrapperStyle}>
        {Array.from({ length: count }).map((_, i) =>
          GridCardSkeleton ? (
            <GridCardSkeleton key={i} />
          ) : (
            <div key={i} className={styles.gridCard}>
              <Skeleton type={SkeletonTypes.fill} height={20} borderRadius={4} />
              <Skeleton type={SkeletonTypes.fill} height={16} width="50%" borderRadius={4} />
              <div className={styles.gridCardActions}>
                <Skeleton type={SkeletonTypes.fill} height={32} borderRadius={4} />
                <Skeleton type={SkeletonTypes.fill} height={32} borderRadius={4} />
              </div>
            </div>
          ),
        )}
      </div>
    );
  }

  const gridTemplateColumns = columns.map((col) => col.width ?? '1fr').join(' ');
  const wrapperClass = classNames(
    styles.tableWrapper,
    tableBreakpoint === 'lg' ? styles.tableWrapperLg : styles.tableWrapperMd,
  );
  const cssVars = { '--entity-list-cols': gridTemplateColumns } as CSSProperties;

  return (
    <div className={wrapperClass} style={cssVars}>
      <div className={classNames(styles.entityListGridRow, styles.headerRow)}>
        {columns.map((col) => (
          <Skeleton key={col.key} type={SkeletonTypes.fill} height={16} borderRadius={4} />
        ))}
      </div>
      {Array.from({ length: tableCount }).map((_, i) => (
        <div key={i} className={classNames(styles.entityListGridRow, styles.row)}>
          {columns.map((col) => (
            <Skeleton key={col.key} type={SkeletonTypes.fill} height={16} borderRadius={4} />
          ))}
        </div>
      ))}
    </div>
  );
};
