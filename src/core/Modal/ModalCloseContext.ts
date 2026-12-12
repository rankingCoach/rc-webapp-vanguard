import { createContext } from 'react';

/** Whether the nearest Modal panel has a usable managed close. */
export const ModalCloseContext = createContext<'unavailable' | 'visible' | 'hidden-by-css'>('unavailable');
