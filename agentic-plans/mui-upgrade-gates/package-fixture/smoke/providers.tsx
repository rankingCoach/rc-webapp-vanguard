/**
 * Providers, set up the way rc-webapp does today: a react-redux <Provider>. Since the Redux removal (Option A) Vanguard
 * imports no react-redux and needs no Provider (the store reaches it through `VanguardThemeProvider store` /
 * `VanguardStoreProvider`); this wrapper only shows that keeping one is harmless. Nothing else (no MUI ThemeProvider,
 * no LocalizationProvider) is needed.
 */
import { configureStore } from '@reduxjs/toolkit';
import { render, type RenderOptions } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';
import { Provider } from 'react-redux';

export const makeStore = () => configureStore({ reducer: { app: (state: Record<string, never> = {}) => state } });

export const renderWithProviders = (ui: ReactElement, options?: Omit<RenderOptions, 'wrapper'>) => {
  const store = makeStore();
  const Wrapper = ({ children }: { children: ReactNode }) => <Provider store={store}>{children}</Provider>;
  return render(ui, { wrapper: Wrapper, ...options });
};
