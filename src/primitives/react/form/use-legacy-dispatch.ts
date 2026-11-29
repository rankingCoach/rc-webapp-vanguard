import { useCallback } from 'react';
import type { VanguardDispatch } from '../../../core/_internal/store-contract';
import { useVanguardStore } from '../../../core/VanguardStoreProvider/VanguardStoreProvider';
import { isLocalFormAction } from './local-form-action';

const isDev = () => {
  try {
    return import.meta.env?.MODE !== 'production';
  } catch {
    return false;
  }
};

let warnedNoStore = false;
/** Test hook: forget that the missing-store warning was shown. */
export const resetMissingStoreWarning = () => {
  warnedNoStore = false;
};

/**
 * D9 single dispatch shim: the ONLY place in the input path that dispatches. Consumer form setters
 * (`formconfig.setStateValue`, `setStateValueArray`, ModalStepper `slice.setStep`) are called as plain functions;
 * whatever they return that is not `undefined` (action object or thunk) is dispatched, exactly as the inputs did
 * with `dispatch(setter(...))`. A setter that already dispatches itself and returns nothing is a no-op here.
 * Redux removal (Option A), resolution order: 1. `own`, the dispatch carried by the config (formconfig element
 * `dispatch`, useFormConfig `dispatch`, ModalStepper `dispatch`): the consumer's nearest store, correct under nested
 * Providers; 2. the `VanguardStoreProvider` / `VanguardThemeProvider store`; 3. none: an input renders as a plain
 * input, a returned action is dropped and the first drop warns once in development (a silent drop is the failure mode).
 */
export const useLegacyDispatch = (own?: VanguardDispatch) => {
  const store = useVanguardStore();
  const dispatch = own ?? store?.dispatch;
  return useCallback(
    (result: unknown) => {
      if (result === undefined) return;
      // F4 (useFormStore): the setter's result writes the form's own store; no store needed.
      if (isLocalFormAction(result)) {
        result();
        return;
      }
      if (dispatch) {
        dispatch(result as never);
      } else if (isDev() && !warnedNoStore) {
        warnedNoStore = true;
        console.warn(
          'Vanguard: a form setter returned an action but no dispatch or store is provided; it was dropped. Put your ' +
            'dispatch on the form config (`dispatch`), or pass your store to VanguardThemeProvider (store prop) or ' +
            'VanguardStoreProvider.',
        );
      }
    },
    [dispatch],
  );
};
