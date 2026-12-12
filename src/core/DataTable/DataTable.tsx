import { classNames } from '@helpers/classNames';
import { dataFlag } from '@helpers/data-attributes';
import React, { createContext, useContext } from 'react';

import { useTableRendering } from '../Table/table-rendering';
import styles from './DataTable.module.scss';

type Section = 'head' | 'body' | 'foot';
const SectionContext = createContext<Section>('body');

export interface DataTableProps {
  children?: React.ReactNode;
  /** Draw the frame in the default look. Plain remains the default for nested tables. */
  appearance?: 'plain' | 'framed';
  /** Accessible caption shown below the table in the default look. Use this or a caption child. */
  caption?: React.ReactNode;
  /** Caller-controlled tools above the scroll viewport in the default look. */
  toolbar?: React.ReactNode;
  /** Caller-controlled pager or row count below the scroll viewport in the default look. */
  pagination?: React.ReactNode;
  /** 'small' = compact rows (admin stats). Default 'medium'. */
  size?: 'small' | 'medium';
  /** Header row stays visible while the wrapper scrolls vertically (give the table a `maxHeight`). */
  stickyHeader?: boolean;
  /** First column stays visible while the wrapper scrolls horizontally. */
  stickyFirstColumn?: boolean;
  /** Max height of the scroll wrapper, e.g. '480px'. Needed for a sticky header to have something to stick in. */
  maxHeight?: string;
  /** Minimum table width (the wrapper scrolls horizontally below it), e.g. '720px'. */
  minWidth?: string;
  className?: string;
  /** Class of the scroll wrapper around the table. */
  containerClassName?: string;
  testId?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
}

/**
 * Plain semantic data table for dense stats/key-value views. Compose it like an HTML table:
 * DataTable > DataTableHead|DataTableBody > DataTableRow > DataTableCell. Cells in DataTableHead render
 * as `<th scope="col">`; a body cell with `header` renders as `<th scope="row">`. Tables nest inside cells.
 */
export const DataTable = (props: DataTableProps) => {
  const modern = useTableRendering() === 'modern';
  const rendering = modern ? 'modern' : undefined;
  const {
    children,
    appearance = 'plain',
    caption,
    toolbar,
    pagination,
    size = 'medium',
    stickyHeader = false,
    stickyFirstColumn = false,
    maxHeight,
    minWidth,
    className,
    containerClassName,
    testId = 'data-table',
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
  } = props;
  const table = (
    <div
      className={classNames(styles.container, appearance === 'framed' && styles.framed, 'vanguard-data-table-container', containerClassName)}
      style={maxHeight ? { maxHeight } : undefined}
      data-testid={`${testId}-container`}
      data-slot={'data-table-container'}
      data-vg-table-rendering={rendering}
    >
      <table
        className={classNames(
          styles.table,
          size === 'small' ? styles.small : undefined,
          stickyHeader ? styles.stickyHeader : undefined,
          stickyFirstColumn ? styles.stickyFirstColumn : undefined,
          'vanguard-data-table',
          className,
        )}
        style={minWidth ? { minWidth } : undefined}
        data-testid={testId}
        data-slot={'data-table'}
        data-vg-table-rendering={rendering}
        data-size={size}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
      >
        {modern && caption != null && <caption data-slot="data-table-caption">{caption}</caption>}
        {children}
      </table>
    </div>
  );

  return (
    <>
      {modern && toolbar != null && typeof toolbar !== 'boolean' && (
        <div className={styles.controls} data-slot="data-table-toolbar" data-vg-table-rendering="modern">{toolbar}</div>
      )}
      {table}
      {modern && pagination != null && typeof pagination !== 'boolean' && (
        <div className={classNames(styles.controls, styles.pagination)} data-slot="data-table-pagination" data-vg-table-rendering="modern">{pagination}</div>
      )}
    </>
  );
};

export interface DataTableSectionProps {
  children?: React.ReactNode;
  className?: string;
}

export const DataTableHead = ({ children, className }: DataTableSectionProps) => (
  <SectionContext.Provider value={'head'}>
    <thead data-slot={'data-table-head'} className={classNames(styles.head, className)}>
      {children}
    </thead>
  </SectionContext.Provider>
);

export const DataTableBody = ({ children, className }: DataTableSectionProps) => (
  <SectionContext.Provider value={'body'}>
    <tbody data-slot={'data-table-body'} className={className}>
      {children}
    </tbody>
  </SectionContext.Provider>
);

export const DataTableFoot = ({ children, className }: DataTableSectionProps) => (
  <SectionContext.Provider value={'foot'}>
    <tfoot data-slot={'data-table-foot'} className={classNames(styles.foot, className)}>
      {children}
    </tfoot>
  </SectionContext.Provider>
);

export interface DataTableRowProps {
  children?: React.ReactNode;
  /** Highlight the row on hover (body rows). */
  hover?: boolean;
  selected?: boolean;
  onClick?: (event: React.MouseEvent<HTMLTableRowElement>) => void;
  className?: string;
  testId?: string;
}

export const DataTableRow = (props: DataTableRowProps) => {
  const { children, hover = false, selected = false, onClick, className, testId } = props;
  return (
    <tr
      className={classNames(
        hover ? styles.hover : undefined,
        selected ? styles.selected : undefined,
        onClick ? styles.clickable : undefined,
        className,
      )}
      aria-selected={selected || undefined}
      onClick={onClick}
      data-testid={testId}
      data-slot={'data-table-row'}
      data-selected={dataFlag(selected)}
    >
      {children}
    </tr>
  );
};

export interface DataTableCellProps {
  children?: React.ReactNode;
  /** Render a header cell (`th`). Automatic inside DataTableHead; use it for row labels in the body. */
  header?: boolean;
  /** Default: 'col' in DataTableHead, 'row' for a body `header` cell. */
  scope?: 'col' | 'row' | 'colgroup' | 'rowgroup';
  /** Right-aligned tabular numbers. */
  numeric?: boolean;
  align?: 'left' | 'center' | 'right';
  colSpan?: number;
  rowSpan?: number;
  /** Shade the cell like a header (key column of a key/value table). */
  muted?: boolean;
  className?: string;
  style?: React.CSSProperties;
  title?: string;
  testId?: string;
}

export const DataTableCell = (props: DataTableCellProps) => {
  const section = useContext(SectionContext);
  const { children, header, scope, numeric = false, align, colSpan, rowSpan, muted = false, className, style, title, testId } =
    props;
  const isHeader = header ?? section === 'head';
  const Tag = isHeader ? 'th' : 'td';
  const resolvedScope = isHeader ? (scope ?? (section === 'head' ? 'col' : 'row')) : scope;
  return (
    <Tag
      scope={resolvedScope}
      colSpan={colSpan}
      rowSpan={rowSpan}
      title={title}
      data-testid={testId}
      data-slot={'data-table-cell'}
      className={classNames(
        styles.cell,
        isHeader ? styles.headerCell : undefined,
        numeric ? styles.numeric : undefined,
        align ? styles[`align-${align}`] : undefined,
        muted ? styles.muted : undefined,
        className,
      )}
      style={style}
    >
      {children}
    </Tag>
  );
};
