/**
 * Redux removal (owner priority 2026-11-29, Option A): Vanguard never imports react-redux, @reduxjs/toolkit, redux or
 * redux-persist. Where today's public form API carries Redux things (setters that return actions, a consumer
 * `reducer` selector, ModalStepper's `slice.setStep`, the error-boundary store), Vanguard uses these local structural
 * types instead. The real Redux/Toolkit types are assignable to them (pinned by _store-contract-types.spec.ts).
 */

/** Anything a Redux store dispatches: an action object or a thunk. */
export type VanguardAction = { type: string } | ((...args: never[]) => unknown);

export type VanguardDispatch = (action: never) => unknown;

/** The part of a Redux store Vanguard uses. A Redux Toolkit `EnhancedStore` (or `configureStore()` result) fits. */
export interface VanguardStore<S = unknown> {
  getState(): S;
  subscribe(listener: () => void): () => void;
  dispatch: VanguardDispatch;
}

/** A Toolkit action creator with a payload (`slice.actions.setX`), structurally. */
export type VanguardActionCreator<P = never> = (payload: P) => { type: string; payload: P };

/** A Toolkit slice's `actions` object (CaseReducerActions), structurally. */
export type VanguardSliceActions = Record<string, (...args: never[]) => unknown>;

/** A Toolkit `PayloadAction`, structurally. */
export type VanguardPayloadAction<P = unknown> = { type: string; payload: P };
