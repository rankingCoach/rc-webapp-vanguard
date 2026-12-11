import styles from './EntityListTable.module.scss';
import { useIsScrolledToHorizontalEnd } from '@custom-hooks/use-is-scrolled-to-horizontal-end';
import { classNames } from '@helpers/classNames';
import { translationService } from '@services/translation.service';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { Icon } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Input } from '@vanguard/Input/Input';
import { Render } from '@vanguard/Render/Render';
import { Skeleton } from '@vanguard/Skeleton/Skeleton';
import React, { type CSSProperties, type ReactNode, useMemo, useRef } from 'react';
import type { ColumnDef, SortState } from '../types';
import { EntityListTableHeader } from './EntityListTableHeader';
import { EntityListTableRow } from './EntityListTableRow';

type EntityListTableProps<TItem> = {
  items: TItem[];
  columns: ColumnDef<TItem>[];
  sort: SortState;
  onToggleSort: (columnKey: string) => void;
  columnSearches: Record<string, string>;
  onColumnSearchChange: (columnKey: string, value: string) => void;
  onClearAllSearches: () => void;
  isSearchActive: boolean;
  getItemKey: (item: TItem) => string;
  onRowClick?: (item: TItem) => void;
  loading?: boolean;
  showIndexColumn?: boolean;
  tableBreakpoint?: 'md' | 'lg';
  /** When true, expand the inner grid to fill the wrapper instead of shrinking to content. */
  fullWidth?: boolean;
  /** When true, drop the wrapper's max-height so the page scrolls as a single surface. */
  noMaxHeight?: boolean;
  // Rendered inside the scroll container, below the rows. The infinite-scroll
  // sentinel must live here so the IntersectionObserver tracks it against the
  // container that actually scrolls.
  footer?: ReactNode;
};

export const EntityListTable = <TItem,>(props: EntityListTableProps<TItem>) => {
  const {
    items,
    columns,
    sort,
    onToggleSort,
    columnSearches,
    onColumnSearchChange,
    onClearAllSearches,
    isSearchActive,
    getItemKey,
    onRowClick,
    loading,
    showIndexColumn,
    tableBreakpoint = 'md',
    fullWidth,
    noMaxHeight,
    footer,
  } = props;

  const gridTemplateColumns = useMemo(() => {
    const colWidths = columns.map((col) => col.width ?? '1fr').join(' ');
    return showIndexColumn ? `40px ${colWidths}` : colWidths;
  }, [columns, showIndexColumn]);

  const hasAnyColumnSearch = useMemo(() => columns.some((col) => col.searchable), [columns]);
  const lastColumnIndex = columns.length - 1;
  // The actions column is the only column that pins, and only as the last one: it carries
  // the table's right inset and the divider that separates it from the scrolling columns.
  const hasStickyActionsColumn = columns[lastColumnIndex]?.type === 'actions';

  const scrollableRef = useRef<HTMLDivElement>(null);
  const isScrolledToHorizontalEnd = useIsScrolledToHorizontalEnd(scrollableRef);

  const containerClass = classNames(
    styles.tableWrapper,
    tableBreakpoint === 'lg' ? styles.tableWrapperLg : styles.tableWrapperMd,
    noMaxHeight && styles.tableWrapperNoMaxHeight,
  );
  const cssVars = { '--entity-list-cols': gridTemplateColumns } as CSSProperties;

  return (
    <div
      ref={scrollableRef}
      className={containerClass}
      style={cssVars}
      data-scroll-x-at-end={isScrolledToHorizontalEnd}
    >
      <div
        className={classNames(
          styles.tableInner,
          fullWidth && styles.tableInnerFullWidth,
          hasStickyActionsColumn && styles.tableInnerStickyActionsColumn,
        )}
      >
        <div className={styles.stickyHeader}>
          <EntityListTableHeader
            columns={columns}
            sort={sort}
            onToggleSort={onToggleSort}
            showIndexColumn={showIndexColumn}
          />

          <Render if={hasAnyColumnSearch}>
            <div className={styles.searchRow}>
              {showIndexColumn && <div />}
              {columns.map((col, index) => {
                if (col.searchable && col.SearchCell) {
                  return (
                    <div key={col.key}>
                      <col.SearchCell
                        value={columnSearches[col.key] ?? ''}
                        onChange={(value) => onColumnSearchChange(col.key, value)}
                      />
                    </div>
                  );
                }
                if (col.searchable) {
                  const placeholder = col.searchPlaceholder
                    ? col.searchPlaceholder
                    : translationService.get('Filter %field%...', { field: col.header.toLowerCase() }).value;
                  const currentValue = columnSearches[col.key] ?? '';
                  return (
                    <div key={col.key} className={styles.searchInputWrap}>
                      <Input
                        className={styles.searchInputCompact}
                        size="small"
                        label={false}
                        placeholder={placeholder}
                        value={currentValue}
                        onValueChange={(value) => onColumnSearchChange(col.key, value)}
                      />
                      <Render if={!!currentValue}>
                        <button
                          type="button"
                          onClick={() => onColumnSearchChange(col.key, '')}
                          className={styles.searchClearBtn}
                          aria-label={translationService.get('Clear %field% filter', { field: col.header }).value}
                        >
                          <Icon>{IconNames.close}</Icon>
                        </button>
                      </Render>
                    </div>
                  );
                }
                const stickyClass = col.type === 'actions' ? styles.stickyRight : '';
                if (index === lastColumnIndex) {
                  return (
                    <div key={col.key} className={stickyClass}>
                      <div className={classNames(styles.clearAllCell, !isSearchActive && styles.clearAllCellHidden)}>
                        <Button
                          type={ButtonTypes.muted}
                          size={ButtonSizes.medium}
                          icon={IconNames.close}
                          iconPosition="left"
                          onClick={onClearAllSearches}
                        >
                          Clear all
                        </Button>
                      </div>
                    </div>
                  );
                }
                return <div key={col.key} className={stickyClass} />;
              })}
            </div>
          </Render>
        </div>

        <Render if={!loading}>
          <div className={styles.body}>
            {items.map((item, index) => (
              <EntityListTableRow
                key={getItemKey(item)}
                item={item}
                columns={columns}
                index={showIndexColumn ? index + 1 : undefined}
                onRowClick={onRowClick}
              />
            ))}
          </div>
        </Render>

        <Render if={!!loading}>
          {/*
           * Render the skeleton inside the grid so each row inherits the same
           * `subgrid` column tracks as a real row — one shimmer per column,
           * widths match the actual table.
           */}
          <div className={styles.body}>
            {Array.from({ length: 10 }).map((_, rowIdx) => (
              <div key={rowIdx} className={classNames(styles.entityListGridRow, styles.row)}>
                {showIndexColumn && (
                  <div>
                    <Skeleton width="100%" height={24} borderRadius={4} />
                  </div>
                )}
                {columns.map((col) => (
                  <div key={col.key}>
                    <Skeleton width="100%" height={24} borderRadius={4} />
                  </div>
                ))}
              </div>
            ))}
          </div>
        </Render>

        {/*
         * One overlay for the whole table's sticky-column divider — it spans header and
         * body, so the stroke stays unbroken where per-cell shadows used to segment it.
         * Last child, and painted above every cell.
         */}
        <Render if={hasStickyActionsColumn}>
          <div className={styles.stickyEdge} aria-hidden="true" />
        </Render>
      </div>
      {footer}
    </div>
  );
};
