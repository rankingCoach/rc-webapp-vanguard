import { createContext, type ReactNode } from 'react';

import type { TableRowProps } from './Table';

export type TableSelectionPresentation = {
  header: ReactNode;
  summary: ReactNode;
  row: (row: TableRowProps) => { id?: string; selected: boolean; checkbox: ReactNode } | undefined;
};

export const TableSelectionContext = createContext<TableSelectionPresentation | undefined>(undefined);
