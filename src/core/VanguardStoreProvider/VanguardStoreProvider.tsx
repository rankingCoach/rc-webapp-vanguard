import React, { createContext, useContext } from 'react';
import type { VanguardStore } from '../_internal/store-contract';

const VanguardStoreContext = createContext<VanguardStore | null>(null);

export interface VanguardStoreProviderProps {
  /** The consumer's store: anything with `getState`, `subscribe` and `dispatch` (a Redux store fits). */
  store?: VanguardStore | null;
  children?: React.ReactNode;
}

/**
 * Hands the consumer's store to Vanguard's form binding without Vanguard importing react-redux (Redux removal,
 * Option A). Form setters that return an action (`formconfig.setStateValue`, ModalStepper `slice.setStep`) are
 * dispatched to it, and `useFormConfig({ reducer })` reads it. Optional: without it inputs render as plain inputs and
 * an action returned by a setter is dropped with one development warning. VanguardThemeProvider's `store` prop does
 * the same; use this one where the theme provider is not mounted (WordPress, tests).
 */
export const VanguardStoreProvider = ({ store = null, children }: VanguardStoreProviderProps) => (
  <VanguardStoreContext.Provider value={store}>{children}</VanguardStoreContext.Provider>
);

/** The nearest provided store, or `null`. */
export const useVanguardStore = () => useContext(VanguardStoreContext);
