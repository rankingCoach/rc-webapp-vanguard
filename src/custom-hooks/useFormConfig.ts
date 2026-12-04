/**
 * The plan with this hook is to automatically create a ref and bind it to input
 * Bind default value from store
 * trigger store updates when changes happen
 */
import { FormConfigTextPrevention } from '@helpers/input-preventions/prevent-input-types';
import { setFieldValidity, validInput } from '@helpers/validators/valid-input/valid-input';
import { CustomErrorsKeys, ErrorsKeys } from '@helpers/validators/valid-input/validate-input-errors';
import { FormConfigValidation } from '@helpers/validators/valid-input/validate-input-types.ts';
import { ValidationResultWithInfo } from '@vanguard/Form/extract-error-scopes';
import React, { Dispatch, MutableRefObject, SetStateAction, useEffect, useRef } from 'react';
import type { VanguardDispatch, VanguardSliceActions } from '../core/_internal/store-contract';
import { useStoreSelector } from '../core/VanguardStoreProvider/use-store-selector';
import { useLegacyDispatch } from '../primitives/react/form/use-legacy-dispatch';

/**
 * Types
 */
export type FormFieldType =
  | 'InputBase'
  | 'Input'
  | 'InputNumber'
  | 'Textarea'
  | 'Autocomplete'
  | 'Select'
  | 'Checkbox'
  | 'RadioButtonGroup'
  | 'Slider'
  | 'ColorPicker';

/**
 * A message shown under a form field. Usually one of the shared error keys, but a plain
 * string (e.g. a context-specific translation key from `validation.requiredErrorMessage`) is allowed too.
 */
export type FormErrorMessage = ErrorsKeys | CustomErrorsKeys | string;

export type FormConfigElement<T = any> = {
  fieldType?: FormFieldType;
  arrayPosition?: number;
  isArray?: boolean;
  valueMappers?: {
    toPrimitive: <U>(value: any) => string | boolean | number;
    toObject: <U>(value: string | boolean | number) => Partial<any>;
  };
  _autocompleteRef?: MutableRefObject<any>; // us
  _inputRef?: MutableRefObject<any>;
  _onChange?: (event?: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  _onBlur?: (event?: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  validateOn?: 'change' | 'blur';
  stateFieldName?: string;
  stateValue?: any;
  setStateValue?: any; // TODO: a.kott: Find the correct types here! TypedDispatch<any>; //Dispatch<SetStateAction<T>> | null;
  setStateValueArray?: any; //TypedDispatch<T>;//Dispatch<SetStateAction<any>> | null;
  setInternalInputs?: any; //TypedDispatch<T>;//Dispatch<SetStateAction<FormConfigElement>> | null;
  getValue?: () => any;
  initialValue?: any;
  getInitialValue?: () => string;
  validation?: FormConfigValidation;
  errorMatching?: Record<string, any>[];
  serverSideErrorsField?: {
    stateErrorFieldName: string;
  };
  prevention?: FormConfigTextPrevention;
  hasError?: boolean;
  setHasError?: Dispatch<SetStateAction<boolean>>;
  errors?: FormErrorMessage[] | null;
  setErrors?: Dispatch<SetStateAction<FormErrorMessage[]>>;
  isDirty?: boolean;
  setIsDirty?: Dispatch<SetStateAction<boolean>>;
  passError?: string | Array<string | undefined | null>;
  /**
   * The dispatch this field's setters go to (primary path): the consumer's own form hook puts the dispatch of its
   * nearest store on every element (e.g. react-redux `useDispatch()`), so nested stores, stories and specs need no
   * extra provider. Without it: the VanguardStoreProvider / VanguardThemeProvider `store`; without that, dropped with
   * one development warning.
   */
  dispatch?: VanguardDispatch;
};

export type FormConfig<T> = Partial<Record<keyof T, FormConfigElement<T>>>;

type Options<T> = {
  /** Selects this form's state from the store given to VanguardStoreProvider / VanguardThemeProvider (`store`). */
  reducer?: (state: any) => any;
  /**
   * This form's state as the consumer's own hook selects it (e.g. react-redux `useSelector(reducer)`). Given: Vanguard
   * does not read any store. Not given: `reducer` is applied to the VanguardStoreProvider store.
   */
  state?: any;
  /** The consumer's dispatch (e.g. react-redux `useDispatch()`), carried on every element; see `FormConfigElement`. */
  dispatch?: VanguardDispatch;
  validateOn?: 'change' | 'blur';
  /** The slice's action creators (a Toolkit `slice.actions` fits); their results are dispatched to that store. */
  slice?: VanguardSliceActions;
  debugDisplayBeErrors?: boolean;
  inputs: Partial<FormConfig<T>>;
  stateErrorsConfig?: {
    errorsStateFieldName: string;
  };
};

/**
 * Hook
 * ---------------------------------------------------------------------------------------------------------------------
 */
export function useFormConfig<T>(config: Options<T>): {
  formConfig: Partial<FormConfig<T>>;
  isValid: () => boolean;
  getData: () => Partial<T>;
  getChangedData: () => Partial<T>;
  resetForm: () => void;
  validateFromState: () => void;
} {
  const inputs: Partial<Partial<Record<keyof T, FormConfigElement<T>>>> = config.inputs;
  const reducer = config.reducer;
  config.validateOn = config.validateOn ?? 'change';
  const slice = config.slice;
  const internalInputs = useRef({});
  // Consumer state first; the store contract only when none is given (no store read, no subscription then).
  const fromStore = useStoreSelector(config.state === undefined ? config.reducer : undefined);
  const selected = config.state !== undefined ? config.state : fromStore;
  const reduxData = (selected ?? {}) as Record<string, any>;
  const reduxSlice = config.slice ?? {};
  const stateErrorsConfig = config.stateErrorsConfig ?? { errorsStateFieldName: 'errors' };

  const dispatch = useLegacyDispatch(config.dispatch);

  useEffect(() => {
    const errorField = stateErrorsConfig.errorsStateFieldName;
    const errors: ValidationResultWithInfo[] = reduxData[errorField];
    if (errors && errors.length > 0) {
      validateFromState();
    }
  }, [reduxData[stateErrorsConfig?.errorsStateFieldName]]);

  /**
   * Process Form Fields
   * ---
   */
  for (const key in inputs) {
    const stringKey = key as string;

    // Update Form Field properties
    inputs[key] = {
      //@ts-ignore
      ...inputs[stringKey],
      _autocompleteRef: useRef(null),
      _inputRef: useRef(null),
      stateFieldName: stringKey,
      reducer: (reducer ? selected : undefined) ?? null,
      ...(config.dispatch ? { dispatch: config.dispatch } : {}),
      slice: slice,
      stateValue: null,
      setStateValue: null,
      setStateValueArray: null,
      validateOn: config.validateOn,
      getValue: function () {
        if (this.fieldType == 'InputNumber') {
          return parseInt(this._inputRef?.current?.value);
        }
        if (this.fieldType == 'Checkbox') {
          return this._inputRef?.current?.checked as boolean;
        }
        if (this.fieldType == 'Autocomplete') {
          // @todo implement all autocomplete types (array, object, string)
          return this._inputRef?.current?.value as string;
        }
        if (this.fieldType == 'ColorPicker') {
          return this._inputRef?.current?.value as string;
        }

        // Use default
        return (this._inputRef?.current?.value ?? undefined) as string; // by default treat as Input/Textarea
      },
      initialValue: reduxData['initialState'] ? reduxData['initialState'][stringKey] : null, // reduxData["initialState"][stringKey]
      getInitialValue: function () {
        return this.initialValue;
      },
      //
      errors: null,
      setErrors: null,
      hasError: null,
      setHasError: null,
      isDirty: null,
      setIsDirty: null,
    };

    // Internal inputs
    //@ts-ignore
    inputs['_addInternalInput'] = (input: FormConfigElement) => {
      if (input.stateFieldName) {
        let idx = '';
        if (input.arrayPosition) {
          idx = `${input.arrayPosition}`;
        }
        //@ts-ignore
        internalInputs.current[input.stateFieldName + idx] = input;
        //@ts-ignore
        inputs[input.stateFieldName + idx] = input;
      }
      //@ts-ignore
      inputs['_removeInternalInput'] = (input: FormConfigElement) => {
        if (input.stateFieldName) {
          let idx = '';
          if (input.arrayPosition) {
            idx = `${input.arrayPosition}`;
          }
          //@ts-ignore
          delete internalInputs.current[input.stateFieldName + idx];
          //@ts-ignore
          delete inputs[input.stateFieldName + idx];
        }
      };
      //@ts-ignore
      inputs['_internalInputs'] = internalInputs;
    };
  }

  /**
   * Function: is Form valid?
   * ---
   */
  const isValid = (): boolean => {
    let isFromValid = true;
    //todo deprecation warning
    for (const inputKey in internalInputs.current) {
      //@ts-ignore
      const isInputValid = validInput(internalInputs.current[inputKey]);
      isFromValid = isFromValid && isInputValid;
    }

    return isFromValid;
  };

  /**
   * Get all Form Fields
   * ---
   */

  const getData = (): Partial<T> => {
    const data: T = {} as any;
    for (const key in internalInputs.current) {
      //@ts-ignore
      if (internalInputs.current[key] && internalInputs.current[key]?.getValue) {
        //@ts-ignore
        data[key] = internalInputs.current[key]?.getValue?.() as any;
      }
    }
    return data;
  };

  /**
   * Get changed (dirty) Form Fields
   * ---
   */
  const getChangedData = (): Partial<T> => {
    const data: T = {} as any;
    for (const key in internalInputs.current) {
      //@ts-ignore
      if (internalInputs.current[key]?.isDirty) {
        //@ts-ignore
        data[key] = internalInputs.current[key]?.getValue?.() as any;
      }
    }
    return data;
  };

  /**
   * Reset Form fields values to initial state
   * ---
   */
  const resetForm = () => {
    const resetState = reduxSlice['resetState'] as any; //() => {};
    dispatch(resetState());
  };

  /**
   * Validate from Redux State (set Backend errors)
   * ---
   */
  function traverseObject(obj: any, path: string): any {
    const keys = path.split('.');
    let current = obj;
    for (const key of keys) {
      if (Object.hasOwn(current, key)) {
        current = current[key];
      } else {
        return undefined;
      }
    }
    return current;
  }

  const validateFromState = () => {
    const errorField = stateErrorsConfig.errorsStateFieldName;
    if (Object.hasOwn(reduxData, errorField)) {
      const errors: ValidationResultWithInfo[] = reduxData[errorField];

      if (config.debugDisplayBeErrors) {
        console.info(errors);
      }
      for (const key in internalInputs.current) {
        //@ts-ignore
        const input = internalInputs.current[key];
        let errorMessage = '';
        for (const serverError of errors) {
          let errorMatchingsArr = input['errorMatching'] ?? [];
          if (!Array.isArray(errorMatchingsArr)) errorMatchingsArr = [errorMatchingsArr];
          for (const errorMatchings of errorMatchingsArr) {
            for (const errorPath in errorMatchings) {
              if (Object.hasOwn(errorMatchings, errorPath)) {
                const matching = errorMatchings[errorPath];
                const errorObj = traverseObject(serverError, errorPath);
                if (errorObj !== undefined) {
                  if (typeof matching === 'boolean' && matching === true) {
                    errorMessage = serverError.errorMessage as any;
                    break;
                  } else if (typeof matching === 'string' && matching === errorObj) {
                    errorMessage = serverError.errorMessage as any;
                    break;
                  }
                }
              }
            }
          }
        }
        if (errorMessage) {
          // Error found
          //@ts-ignore
          setFieldValidity(inputs[key] as FormConfigElement, false, errorMessage as any);
        } else {
          // No error
          //@ts-ignore
          setFieldValidity(inputs[key] as FormConfigElement, true);
        }
      }
    }
  };

  /**
   * Return
   * ---
   */
  return { formConfig: inputs, isValid, getData, getChangedData, resetForm, validateFromState };
}
