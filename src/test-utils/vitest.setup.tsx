import { EnhancedStore } from '@reduxjs/toolkit';
// rc-webapp's vitest.setup: jest-dom matchers for every spec, no per-file import.
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import React from 'react';
import { afterEach } from 'vitest';

// D15: MUI-ported CSS, kept as the last stylesheet in <head> like the builds append it last to vanguard.css.
import '../styles/mui-compat.scss';

import { PersistGates } from '../components/PersistGates';
import { VanguardStoreProvider } from '../core/VanguardStoreProvider/VanguardStoreProvider';
import { DESIGN_LANGUAGE_BODY_ATTRIBUTE } from '../helpers/is-design-language';
import { keepMuiCompatLast } from '../styles/keep-mui-compat-last';
import { storeNonPersist } from './get-storybook-decorator';
import { installPointerCapture } from './pointer-capture';

if (typeof navigator !== 'undefined' && /\bjsdom\b/i.test(navigator.userAgent)) {
  installPointerCapture();
}

keepMuiCompatLast();
afterEach(() => {
  cleanup();
  // renderWithDesignLanguage (test-utils) sets it; every test starts without the design language.
  if (typeof document !== 'undefined') {
    document.body?.removeAttribute(DESIGN_LANGUAGE_BODY_ATTRIBUTE);
  }
});
// Plan §36.2 B.3 / §36.5: no global preload of the lazy MUI fallback routes (loading every fallback in every spec
// file's hook made cold full runs slow and flaky). A spec that deliberately renders a MUI route (an unmodelled prop)
// calls preloadMuiFallbacks() in its own beforeAll; the gate allow-lists exactly those files. Any other spec that
// reached a lazy route would render empty and fail — the full run is the reachability audit.

// Global test wrapper component (framework-agnostic)
export const GlobalTestWrapper = ({
  children,
  customStore,
}: {
  children: React.ReactNode;
  customStore?: EnhancedStore;
}) => (
  <PersistGates customStore={customStore || storeNonPersist} shouldPersist={false}>
    {/* Redux removal (Option A): Vanguard reads the store through its own provider, next to react-redux's. */}
    <VanguardStoreProvider store={customStore || storeNonPersist}>{children}</VanguardStoreProvider>
  </PersistGates>
);

// Global test wrapper factory function
export const createGlobalTestWrapper = (customStore?: EnhancedStore) => {
  return ({ children }: { children: React.ReactNode }) => (
    <PersistGates customStore={customStore || storeNonPersist} shouldPersist={false}>
      <VanguardStoreProvider store={customStore || storeNonPersist}>{children}</VanguardStoreProvider>
    </PersistGates>
  );
};
