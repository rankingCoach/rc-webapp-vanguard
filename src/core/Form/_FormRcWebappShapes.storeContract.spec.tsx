import type { EnhancedStore } from '@reduxjs/toolkit';
import { type RenderOptions, render as rtlRender } from '@testing-library/react';
import React from 'react';
import { vi } from 'vitest';
import { VanguardStoreProvider } from '../VanguardStoreProvider/VanguardStoreProvider';

/**
 * Redux removal (Option A): the rc-webapp form shapes (_FormRcWebappShapes: value write, array write via arrayPosition,
 * errors from state via errorMatching, resetForm) with a REAL Redux store handed to Vanguard only through the
 * structural contract (VanguardStoreProvider), and NO react-redux Provider in the tree. Same cases, same assertions:
 * the shapes spec runs here with a render that mounts only VanguardStoreProvider. A react-redux hook left in the form
 * path would throw ("could not find react-redux context value").
 */
vi.mock('../../../test-utils/test-utils', () => ({
  render: (ui: React.ReactElement, options?: RenderOptions & { customStore?: EnhancedStore }) => {
    const { customStore, ...rest } = options ?? {};
    return rtlRender(<VanguardStoreProvider store={customStore ?? null}>{ui}</VanguardStoreProvider>, rest);
  },
}));

await import('./_FormRcWebappShapes.spec');
