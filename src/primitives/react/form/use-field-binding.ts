import type { FormConfigElement } from '@custom-hooks/useFormConfig';
import { validInput } from '@helpers/validators/valid-input/valid-input';
import { useMemo } from 'react';
import { useLegacyDispatch } from './use-legacy-dispatch';

/** Field-type specific last step for scalar writes: change the value, or skip the write (e.g. an invalid hex). */
export type ScalarTransform = (value: unknown) => { value?: unknown; skip?: boolean };

export interface FieldBinding {
  /** A formconfig is attached. */
  bound: boolean;
  /** The formconfig can store values (has `setStateValue`). */
  canWrite: boolean;
  /** Apply `valueMappers.toObject` (the stored shape), or return the value unchanged. */
  toStored: (raw: unknown) => unknown;
  /**
   * Store a value with today's semantics: an array field (`arrayPosition` + `setStateValueArray`) dispatches
   * `{ el, idx }` as-is; otherwise the scalar transform runs and `setStateValue(value)` is dispatched.
   */
  write: (stored: unknown, scalar?: ScalarTransform) => void;
  /** Plain `setStateValue(value)`: no mapping, no array branch (inputs that never used them: CheckBox, Slider). */
  writeScalar: (value: unknown) => void;
  /** Tell the Form this field changed (`_onChange`). */
  notifyChange: () => void;
  /** Run the formconfig validation (`validInput`); true without a formconfig. */
  validate: () => boolean;
  /** Call the consumer's `setStateValue` directly, without dispatching (Slider's prop-bound path). */
  callSetter: (value: unknown) => void;
  // Live form state (item 2: inputs read it here, never `formconfig.x`). Accessors read the attached formconfig at
  // the time of the read, as the inputs did; the binding object keeps its identity.
  /** `stateValue`. */
  readonly value: FormConfigElement['stateValue'];
  /** `getValue()` result, or undefined. */
  readonly currentValue: unknown;
  readonly validation: FormConfigElement['validation'];
  readonly errors: FormConfigElement['errors'];
  /** The field's error flag (`hasError`); writable. */
  hasError: FormConfigElement['hasError'];
  /** The Form's error-flag setter, when the Form gave one. */
  readonly setHasError: FormConfigElement['setHasError'];
  /** The ref the Form reads the DOM input through (`_inputRef`); writable. */
  inputRef: FormConfigElement['_inputRef'];
  /** Autocomplete's ref (`_autocompleteRef`). */
  readonly autocompleteRef: FormConfigElement['_autocompleteRef'];
  /** The input kind the Form validates by (`fieldType`); writable. */
  fieldType: FormConfigElement['fieldType'];
}

/**
 * F1 / D9 seam: the ONE place an input writes into its form binding. Today it is backed by the legacy
 * formconfig (consumer slice setters through the dispatch shim); F2–F4 swap the backend behind this interface
 * without touching the inputs.
 */
export const useFieldBinding = (formconfig: FormConfigElement | undefined): FieldBinding => {
  // The element's own dispatch first (primary path), then the store contract.
  const dispatch = useLegacyDispatch(formconfig?.dispatch);
  return useMemo<FieldBinding>(
    () => ({
      bound: Boolean(formconfig),
      canWrite: Boolean(formconfig?.setStateValue),
      toStored: (raw) => (formconfig?.valueMappers?.toObject ? formconfig.valueMappers.toObject(raw as never) : raw),
      write: (stored, scalar) => {
        if (!formconfig?.setStateValue) return;
        if (formconfig.arrayPosition !== undefined && formconfig.setStateValueArray) {
          dispatch(formconfig.setStateValueArray({ el: stored, idx: formconfig.arrayPosition }));
          return;
        }
        const out = scalar ? scalar(stored) : { value: stored };
        if (out.skip) return;
        dispatch(formconfig.setStateValue(out.value));
      },
      writeScalar: (value) => {
        if (formconfig?.setStateValue) dispatch(formconfig.setStateValue(value));
      },
      notifyChange: () => {
        formconfig?._onChange?.();
      },
      validate: () => validInput(formconfig),
      callSetter: (value) => {
        formconfig?.setStateValue?.(value);
      },
      get value() {
        return formconfig?.stateValue;
      },
      get currentValue() {
        return formconfig?.getValue?.();
      },
      get validation() {
        return formconfig?.validation;
      },
      get errors() {
        return formconfig?.errors;
      },
      get hasError() {
        return formconfig?.hasError;
      },
      set hasError(next) {
        if (formconfig) formconfig.hasError = next;
      },
      get setHasError() {
        return formconfig?.setHasError;
      },
      get inputRef() {
        return formconfig?._inputRef;
      },
      set inputRef(next) {
        if (formconfig) formconfig._inputRef = next;
      },
      get autocompleteRef() {
        return formconfig?._autocompleteRef;
      },
      get fieldType() {
        return formconfig?.fieldType;
      },
      set fieldType(next) {
        if (formconfig) formconfig.fieldType = next;
      },
    }),
    [formconfig, dispatch],
  );
};
