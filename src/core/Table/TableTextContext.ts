import { createContext } from 'react';

import type { TextProps } from '@vanguard/Text/Text';

type TableTextProps = Pick<TextProps, 'type' | 'fontWeight' | 'color' | 'textAlign'>;

/** The Text props a surrounding card gives to the texts the Table renders itself: column titles and plain cell values. */
export interface TableTextPresentation {
  header?: TableTextProps;
  cell?: TableTextProps;
  /** The first column's values, on top of `cell`. */
  firstCell?: TableTextProps;
}

export const TableTextContext = createContext<TableTextPresentation>({});
