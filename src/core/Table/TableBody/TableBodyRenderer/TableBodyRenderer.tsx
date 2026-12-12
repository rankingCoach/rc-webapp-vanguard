import { TableColumnProps, TableOptionsProps, TableRowProps } from '@vanguard/Table/Table';
import { TableCell } from '@vanguard/Table/TableCell/TableCell';
import React from 'react';

import type { TableSelectionPresentation } from '../../TableSelectionContext';
import styles from './TableBodyRenderer.module.scss';

export interface TableBodyRendererProps {
  rows?: Array<TableRowProps>;
  columns?: Array<TableColumnProps>;
  options?: TableOptionsProps;
  hideBlurred?: boolean;
  hasGreyBody?: boolean;
  selection?: TableSelectionPresentation;
}

export const TableBodyRenderer = (props: TableBodyRendererProps) => {
  const { rows = [], columns = [], options = {}, hideBlurred, hasGreyBody, selection } = props;
  return (
    <tbody data-slot={'table-body'} className={styles.tableBody}>
      {rows.map((row, i) => {
        const hideRow = row.isBlurred && hideBlurred;
        if (hideRow) {
          return null;
        }
        const rowSelection = selection?.row(row);
        return (
          <tr
            data-slot={'table-row'}
            data-selected={rowSelection?.selected ? '' : undefined}
            aria-selected={rowSelection ? rowSelection.selected : undefined}
            key={rowSelection?.id === undefined ? i : `selection:${rowSelection.id}`}
          >
            {selection && <td data-slot="table-selection-cell">{rowSelection?.checkbox}</td>}
            {columns?.map((column, j) => {
              return (
                <TableCell
                  isBlurred={row.isBlurred}
                  key={`${i}${j}`}
                  row={row}
                  column={column}
                  options={options}
                  rowIndex={i}
                  colIndex={j}
                  hasGreyBody={hasGreyBody}
                />
              );
            })}
          </tr>
        );
      })}
    </tbody>
  );
};
