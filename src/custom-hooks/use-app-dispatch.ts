import { useLegacyDispatch } from '../primitives/react/form/use-legacy-dispatch';

/**
 * Redux removal (Option A): Vanguard's dispatch hook no longer wraps react-redux `useDispatch`. It dispatches to the
 * store given to VanguardStoreProvider / VanguardThemeProvider (`store`), through the same shim as the inputs; without a
 * store the action is dropped with one development warning.
 */
export type TypedDispatch<_T = unknown> = (action: never) => unknown;

export const useAppDispatch = (): ((action: unknown) => void) => useLegacyDispatch();
