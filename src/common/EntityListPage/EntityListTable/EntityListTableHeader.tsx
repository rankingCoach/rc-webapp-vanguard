import styles from './EntityListTable.module.scss';
import { classNames } from '@helpers/classNames';
import { Icon, IconSize } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import React from 'react';
import type { ColumnDef, SortState } from '../types';
import { getDefaultAlign } from '../utils';

type EntityListTableHeaderProps<TItem> = {
  columns: ColumnDef<TItem>[];
  sort: SortState;
  onToggleSort: (columnKey: string) => void;
  showIndexColumn?: boolean;
};

export const EntityListTableHeader = <TItem,>(props: EntityListTableHeaderProps<TItem>) => {
  const { columns, sort, onToggleSort, showIndexColumn = false } = props;

  return (
    <div className={classNames(styles.entityListGridRow, styles.headerRow)}>
      {showIndexColumn && (
        <div className={styles.headerCell}>
          <Text type={TextTypes.textHelp} fontWeight={FontWeights.medium} translate={false}>
            #
          </Text>
        </div>
      )}
      {columns.map((col) => {
        const align = col.align ?? getDefaultAlign(col.type ?? 'string');
        const sortKey = col.sortField ?? col.key;
        const isSorted = sort.key === sortKey;
        const ariaSort = col.sortable
          ? isSorted
            ? sort.direction === 'asc'
              ? 'ascending'
              : 'descending'
            : 'none'
          : undefined;

        const alignClass =
          align === 'right' ? styles.headerCellAlignRight : align === 'center' ? styles.headerCellAlignCenter : '';
        const stickyClass = col.type === 'actions' ? classNames(styles.stickyRight, styles.stickyRightHeader) : '';

        return (
          <div
            key={col.key}
            className={classNames(styles.headerCell, alignClass, stickyClass)}
            aria-sort={ariaSort as React.AriaAttributes['aria-sort']}
          >
            {col.HeaderCell ? (
              // A header that is itself a control (select-all, for instance) replaces the label
              // entirely — it carries its own accessible name, and a sort affordance on such a
              // column would have nothing to sort by.
              <col.HeaderCell />
            ) : col.sortable ? (
              <button type="button" onClick={() => onToggleSort(sortKey)} className={styles.headerButton}>
                <Text type={TextTypes.textHelp} fontWeight={FontWeights.medium}>
                  {col.header}
                </Text>
                {isSorted ? (
                  sort.direction === 'asc' ? (
                    <Icon type={IconSize.small}>{IconNames.arrowUp}</Icon>
                  ) : (
                    <Icon type={IconSize.small}>{IconNames.arrowDown}</Icon>
                  )
                ) : (
                  <span className={styles.headerSortInactive}>
                    <Icon type={IconSize.small}>{IconNames.sorting}</Icon>
                  </span>
                )}
              </button>
            ) : (
              <Text type={TextTypes.textHelp} fontWeight={FontWeights.medium}>
                {col.header}
              </Text>
            )}
          </div>
        );
      })}
    </div>
  );
};
