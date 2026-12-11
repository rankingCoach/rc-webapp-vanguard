import styles from './EntityListTable.module.scss';
import { classNames } from '@helpers/classNames';
import { Text, TextTypes } from '@vanguard/Text/Text';
import React, { memo } from 'react';
import type { ColumnDef } from '../types';
import { CellRenderer } from './CellRenderer';

type EntityListTableRowProps<TItem> = {
  item: TItem;
  columns: ColumnDef<TItem>[];
  index?: number;
  onRowClick?: (item: TItem) => void;
};

const EntityListTableRowInner = <TItem,>(props: EntityListTableRowProps<TItem>) => {
  const { item, columns, index, onRowClick } = props;

  const clickable = !!onRowClick;

  return (
    <div
      className={classNames(styles.entityListGridRow, styles.row, clickable && styles.rowClickable)}
      role={clickable ? 'button' : undefined}
      tabIndex={clickable ? 0 : undefined}
      onClick={clickable ? () => onRowClick(item) : undefined}
      onKeyDown={
        clickable
          ? (event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onRowClick(item);
              }
            }
          : undefined
      }
    >
      {index !== undefined && (
        <div className={styles.indexCell}>
          <Text type={TextTypes.textHelp} translate={false}>
            {index}
          </Text>
        </div>
      )}
      {columns.map((col) => (
        <CellRenderer key={col.key} item={item} column={col} />
      ))}
    </div>
  );
};

export const EntityListTableRow = memo(
  EntityListTableRowInner,
  (prev, next) =>
    prev.item === next.item &&
    prev.columns === next.columns &&
    prev.index === next.index &&
    prev.onRowClick === next.onRowClick,
) as typeof EntityListTableRowInner;
