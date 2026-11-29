import type {
  ActionCreatorWithPayload,
  AnyAction,
  CaseReducerActions,
  EnhancedStore,
  PayloadAction,
  SliceCaseReducers,
  ThunkDispatch,
} from '@reduxjs/toolkit';
import { describe, expectTypeOf, it } from 'vitest';
import type {
  VanguardActionCreator,
  VanguardDispatch,
  VanguardPayloadAction,
  VanguardSliceActions,
  VanguardStore,
} from './store-contract';

/**
 * Redux removal (Option A): Vanguard's public types are local and structural; the real Toolkit / Redux types a
 * consumer passes today must stay assignable to them. @reduxjs/toolkit is imported only here (devDependency).
 */
type S = { name: string; items: string[] };

describe('store contract: Toolkit types are assignable', () => {
  it('EnhancedStore → VanguardStore', () => {
    expectTypeOf<EnhancedStore<S>>().toMatchTypeOf<VanguardStore<S>>();
    expectTypeOf<EnhancedStore<S>>().toMatchTypeOf<Pick<VanguardStore<any>, 'getState'>>();
  });
  it('ThunkDispatch → VanguardDispatch', () => {
    expectTypeOf<ThunkDispatch<S, unknown, AnyAction>>().toMatchTypeOf<VanguardDispatch>();
  });
  it('ActionCreatorWithPayload → VanguardActionCreator', () => {
    expectTypeOf<ActionCreatorWithPayload<string>>().toMatchTypeOf<VanguardActionCreator<string>>();
    expectTypeOf<ActionCreatorWithPayload<any>>().toMatchTypeOf<VanguardActionCreator<any>>();
  });
  it('CaseReducerActions (slice.actions) → VanguardSliceActions', () => {
    expectTypeOf<CaseReducerActions<SliceCaseReducers<S>>>().toMatchTypeOf<VanguardSliceActions>();
  });
  it('PayloadAction → VanguardPayloadAction', () => {
    expectTypeOf<PayloadAction<string>>().toMatchTypeOf<VanguardPayloadAction<string>>();
  });
});
