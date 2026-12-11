import type { ColumnType } from './types';

export const getDefaultAlign = (type: ColumnType | string): 'left' | 'center' | 'right' => {
  switch (type) {
    case 'number':
    case 'currency':
    case 'actions':
      return 'right';
    default:
      return 'left';
  }
};
