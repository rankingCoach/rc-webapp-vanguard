'use client';

import * as React from 'react';

// Ported from MUI 9.5.0 useAutocomplete and useOptionValue. Diagnostic-only
// validation (including validateOptionValues) is omitted; runtime behavior is retained.
export interface FilterOptionsState<Value> {
  inputValue: string;
  getOptionLabel: (option: Value) => string;
}

export interface CreateFilterOptionsConfig<Value> {
  ignoreAccents?: boolean;
  ignoreCase?: boolean;
  limit?: number;
  matchFrom?: 'any' | 'start';
  stringify?: (option: Value) => string;
  trim?: boolean;
}

export interface UseAutocompleteProps<
  Value = any,
  Multiple extends boolean | undefined = false,
  DisableClearable extends boolean | undefined = false,
  FreeSolo extends boolean | undefined = false,
  MappedValue = undefined,
> {
  options: readonly Value[];
  multiple?: Multiple;
  disableClearable?: DisableClearable;
  freeSolo?: FreeSolo;
  getOptionLabel?: (option: Value | (FreeSolo extends true ? string : never)) => string;
  getOptionValue?: (option: Value) => MappedValue;
  getOptionKey?: (option: Value) => string | number;
  getOptionDisabled?: (option: Value) => boolean;
  isOptionEqualToValue?: (option: Value, value: any) => boolean;
  groupBy?: (option: Value) => string;
  filterOptions?: (options: Value[], state: FilterOptionsState<Value>) => Value[];
  onChange?: (event: any, value: any, reason: string, details?: { option: Value | string }) => void;
  onBeforeValueChange?: (
    event: React.SyntheticEvent | undefined,
    value: any,
    reason: string,
    details?: { option: Value | string },
  ) => boolean;
  // Method syntax lets component props retain a narrower callback signature under strictFunctionTypes.
  onInputChange?(event: any, value: string, reason: string): void;
  onHighlightChange?: (event: any, option: Value | null, reason: string) => void;
  onOpen?: (event: any) => void;
  onClose?: (event: any, reason: string) => void;
  [prop: string]: any;
}

export interface UseAutocompleteReturnValue<
  Value = any,
  Multiple extends boolean | undefined = false,
  DisableClearable extends boolean | undefined = false,
  FreeSolo extends boolean | undefined = false,
  HasGroupBy extends boolean = false,
  MappedValue = undefined,
> {
  getRootProps: (other?: Record<string, any>) => Record<string, any>;
  getInputLabelProps: () => Record<string, any>;
  getInputProps: () => Record<string, any>;
  getClearProps: () => Record<string, any>;
  getItemProps: (item?: { index?: number }) => Record<string, any>;
  getPopupIndicatorProps: () => Record<string, any>;
  getListboxProps: (other?: Record<string, any>) => Record<string, any>;
  getOptionFromValue: (value: any) => { option: Value | string } | null;
  getOptionProps: (item: { option: Value; index: number }) => Record<string, any>;
  id: string;
  inputValue: string;
  value: any;
  dirty: boolean;
  expanded: false | HTMLElement | null;
  popupOpen: boolean;
  focused: boolean;
  anchorEl: HTMLElement | null;
  setAnchorEl: React.Dispatch<React.SetStateAction<HTMLElement | null>>;
  focusedItem: number;
  groupedOptions: Value[] | { key: number; index: number; group: string; options: Value[] }[];
}

// Controlledness is fixed on mount, even if a later prop changes to/from undefined.
function useControlled<T>({
  controlled,
  default: defaultProp,
}: {
  controlled: T | undefined;
  default: T | (() => T);
  name?: string;
  state?: string;
}): [T, React.Dispatch<React.SetStateAction<T>>] {
  const { current: isControlled } = React.useRef(controlled !== undefined);
  const [valueState, setValue] = React.useState(defaultProp);
  // biome-ignore lint/correctness/useExhaustiveDependencies: MUI 9.5's dependency list, ported as-is.
  const setValueIfUncontrolled = React.useCallback((newValue: React.SetStateAction<T>) => {
    if (!isControlled) setValue(newValue);
  }, []);
  return [isControlled ? (controlled as T) : valueState, setValueIfUncontrolled];
}

const useEnhancedEffect = typeof window !== 'undefined' ? React.useLayoutEffect : React.useEffect;

function useEventCallback(fn: (...args: any[]) => any): (...args: any[]) => any {
  const ref = React.useRef(fn);
  useEnhancedEffect(() => {
    ref.current = fn;
  });
  return React.useRef((...args: any[]) => {
    const callback = ref.current;
    return callback(...args);
  }).current;
}

// MUI's useId on React >= 18 returns React's id as is; `mui-` is only its fallback for React without useId.
function useId(idOverride?: string): string {
  const reactId = React.useId();
  return idOverride ?? reactId;
}

function usePreviousProps<T extends object>(value: T): Partial<T> {
  const ref = React.useRef<Partial<T>>({});
  React.useEffect(() => {
    ref.current = value;
  });
  return ref.current;
}

function setRef<T>(ref: React.Ref<T> | undefined, value: T | null): void {
  if (typeof ref === 'function') ref(value);
  else if (ref) ref.current = value;
}

// Preserve document.activeElement semantics, including when it is a shadow host.
function getActiveElement(): Element | null {
  return document.activeElement;
}

function contains(parent: Node | null, child: Node | null): boolean {
  if (!parent || !child) return false;
  if (parent.contains(child)) return true;
  const rootNode = child.getRootNode?.();
  if (rootNode && rootNode instanceof ShadowRoot) {
    let next: Node | null = child;
    while (next) {
      if (parent === next) return true;
      next = next.parentNode ?? (next as ShadowRoot).host ?? null;
    }
  }
  return false;
}

// The runtime helper handles all modes; public props enforce the narrower per-mode value types.
const defaultGetOptionValue = (option: any) => option;
const defaultResolveFromOptions = (option: any) => ({
  option,
});
/**
 * Maps and matches Autocomplete values using cached option lookups and custom equality when supplied.
 * Current options take precedence over retained selections created by `filterOptions`.
 *
 * Call `rememberSelectedOption` before resetting the input or publishing an option selection.
 * Retained options survive popup closure and are discarded once no longer selected.
 * Matches wrap the original option or free-solo string; unresolved mapped values return `null`.
 */
function useOptionValue({
  options,
  getOptionValue: getOptionValueProp,
  isOptionEqualToValue: isOptionEqualToValueProp,
  freeSolo,
  multiple,
  value,
}: any) {
  const getOptionValue = getOptionValueProp ?? defaultGetOptionValue;
  const hasOptionValueMapping = getOptionValueProp !== undefined;
  // Determines if an option is equal to a value, considering custom equality and free-solo scenarios.
  const isOptionEqualToValue = React.useCallback(
    (option: any, value: any) => {
      // With value mapping, strings are reserved for free-solo values and cannot identify options.
      if (getOptionValueProp !== undefined && freeSolo && typeof value === 'string') {
        return false;
      }
      // Custom equality takes precedence over comparing the option's mapped value.
      if (isOptionEqualToValueProp) {
        return isOptionEqualToValueProp(option, value);
      }
      return getOptionValue(option) === value;
    },
    [freeSolo, getOptionValue, getOptionValueProp, isOptionEqualToValueProp],
  );
  // Creates a lookup map from option values to their corresponding options for efficient resolution.
  const optionValueMap = React.useMemo(() => {
    if (getOptionValueProp === undefined || isOptionEqualToValueProp) {
      return null;
    }
    return new Map(options.map((option: any) => [getOptionValueProp(option), option]));
  }, [getOptionValueProp, isOptionEqualToValueProp, options]);
  // Wrap matches so null/undefined options remain distinct from lookup misses.
  const resolveFromOptions = React.useMemo(() => {
    if (!hasOptionValueMapping) {
      // Without value mapping, selected values are already options.
      return defaultResolveFromOptions;
    }
    if (isOptionEqualToValueProp) {
      const resolvedOptions = new Map();
      // Custom equality defines matching behavior, so resolve the first matching option.
      return (value: any) => {
        if (freeSolo && typeof value === 'string') {
          // Strings always represent free-solo values when mapping is enabled.
          return {
            option: value,
          };
        }
        // Cache misses as well as matches so unchanged selections do not rescan the options.
        if (!resolvedOptions.has(value)) {
          const index = options.findIndex((option: any) => isOptionEqualToValueProp(option, value));
          resolvedOptions.set(
            value,
            index === -1
              ? null
              : {
                  option: options[index],
                },
          );
        }
        return resolvedOptions.get(value);
      };
    }
    // Default equality uses mapped values as keys, so resolve them through the lookup map.
    return (value: any) => {
      if (freeSolo && typeof value === 'string') {
        // Check before the map because a mapped string and free-solo text are indistinguishable.
        return {
          option: value,
        };
      }
      return optionValueMap.has(value)
        ? {
            option: optionValueMap.get(value),
          }
        : null;
    };
  }, [freeSolo, hasOptionValueMapping, isOptionEqualToValueProp, optionValueMap, options]);
  // Maintains a ref to selected options generated by filterOptions to ensure they persist across renders.
  const selectedGeneratedOptionsRef = React.useRef<any[]>([]);
  const getOptionFromValue = React.useCallback(
    (value: any) => {
      const resolved = resolveFromOptions(value);
      if (resolved !== null) {
        return resolved;
      }
      // A selected option created by filterOptions must survive popup closure and later searches.
      // Keep this fallback outside the options cache so cached misses cannot hide new selections.
      const index = selectedGeneratedOptionsRef.current.findIndex((selectedOption: any) =>
        isOptionEqualToValue(selectedOption, value),
      );
      return index === -1
        ? null
        : {
            option: selectedGeneratedOptionsRef.current[index],
          };
    },
    [resolveFromOptions, isOptionEqualToValue],
  );
  const selectedValues = React.useMemo(() => {
    // `multiple` distinguishes a list of selections from an option that is itself an array.
    if (multiple) {
      return value;
    }
    if (value != null) {
      return [value];
    }
    return [];
  }, [multiple, value]);
  // Default equality supports set lookups; custom equality must compare options and values.
  const selectedValuesSet = React.useMemo(() => {
    if (isOptionEqualToValueProp || selectedValues.length === 0) {
      return null;
    }
    return new Set(
      hasOptionValueMapping && freeSolo
        ? selectedValues.filter((selectedValue: any) => typeof selectedValue !== 'string')
        : selectedValues,
    );
  }, [freeSolo, hasOptionValueMapping, isOptionEqualToValueProp, selectedValues]);
  const isOptionSelected = React.useCallback(
    (option: any) => {
      if (selectedValuesSet) {
        return selectedValuesSet.has(getOptionValue(option));
      }
      return selectedValues.some((value2: any) => value2 != null && isOptionEqualToValue(option, value2));
    },
    [getOptionValue, isOptionEqualToValue, selectedValues, selectedValuesSet],
  );
  // Cleans up selected generated options that are no longer valid after each render.
  React.useEffect(() => {
    // Also discard attempted selections rejected by a controlled value after the render commits.
    if (selectedGeneratedOptionsRef.current.length > 0) {
      selectedGeneratedOptionsRef.current = hasOptionValueMapping
        ? selectedGeneratedOptionsRef.current.filter(isOptionSelected)
        : [];
    }
  });
  // Remembers a selected option that was generated by filterOptions but not present in the current options.
  const rememberSelectedOption = React.useCallback(
    (option: any, optionValue: any) => {
      if (!hasOptionValueMapping || resolveFromOptions(optionValue) !== null) {
        return;
      }
      selectedGeneratedOptionsRef.current = [
        ...selectedGeneratedOptionsRef.current.filter(
          (selectedOption: any) =>
            isOptionSelected(selectedOption) && !isOptionEqualToValue(selectedOption, optionValue),
        ),
        option,
      ];
    },
    [hasOptionValueMapping, resolveFromOptions, isOptionSelected, isOptionEqualToValue],
  );
  return {
    getOptionValue,
    isOptionEqualToValue,
    isOptionSelected,
    getOptionFromValue,
    rememberSelectedOption,
  };
}

function areArraysSame({ array1, array2, parser = (value) => value }: any) {
  return (
    array1 &&
    array2 &&
    array1.length === array2.length &&
    array1.every((prevOption: any, index: any) => parser(prevOption) === parser(array2[index]))
  );
}
// https://stackoverflow.com/questions/990904/remove-accents-diacritics-in-a-string-in-javascript
function stripDiacritics(string: string) {
  return string.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}
export function createFilterOptions<Value = any>(config: CreateFilterOptionsConfig<Value> = {}) {
  const { ignoreAccents = true, ignoreCase = true, limit, matchFrom = 'any', stringify, trim = false } = config;
  return (options: Value[], { inputValue, getOptionLabel }: FilterOptionsState<Value>): Value[] => {
    let input = trim ? inputValue.trim() : inputValue;
    if (ignoreCase) {
      input = input.toLowerCase();
    }
    if (ignoreAccents) {
      input = stripDiacritics(input);
    }
    const filteredOptions = !input ? options : [];
    if (input) {
      const maxResults = Number.isInteger(limit) && limit > 0 ? limit : Infinity;
      options.some((option: any) => {
        let candidate = (stringify || getOptionLabel)(option);
        if (ignoreCase) {
          candidate = candidate.toLowerCase();
        }
        if (ignoreAccents) {
          candidate = stripDiacritics(candidate);
        }
        const matches = matchFrom === 'start' ? candidate.startsWith(input) : candidate.includes(input);
        if (matches) {
          filteredOptions.push(option);
        }
        return filteredOptions.length >= maxResults;
      });
    }
    return typeof limit === 'number' ? filteredOptions.slice(0, limit) : filteredOptions;
  };
}
const defaultFilterOptions = createFilterOptions();
// Number of options to jump in list box when `Page Up` and `Page Down` keys are used.
const pageSize = 5;
const defaultIsActiveElementInListbox = (listboxRef: any) =>
  listboxRef.current !== null && contains(listboxRef.current.parentElement, getActiveElement());
const defaultGetOptionLabel = (option: any) => option.label ?? option;
const MULTIPLE_DEFAULT_VALUE = [];
function getInputValue(value: any, multiple: any, getOptionLabel: any, renderValue: any, getOptionFromValue: any) {
  if (multiple || value == null || renderValue) {
    return '';
  }
  // `getOptionLabel` remains option-facing, so resolve a mapped value before calling it.
  const resolved = getOptionFromValue(value);
  if (resolved === null) {
    return '';
  }
  const optionLabel = getOptionLabel(resolved.option);
  return typeof optionLabel === 'string' ? optionLabel : '';
}
export function useAutocomplete<
  Value = any,
  Multiple extends boolean | undefined = false,
  DisableClearable extends boolean | undefined = false,
  FreeSolo extends boolean | undefined = false,
  MappedValue = undefined,
>(
  props: UseAutocompleteProps<Value, Multiple, DisableClearable, FreeSolo, MappedValue>,
): UseAutocompleteReturnValue<Value, Multiple, DisableClearable, FreeSolo, boolean, MappedValue> {
  const {
    unstable_isActiveElementInListbox = defaultIsActiveElementInListbox,
    unstable_classNamePrefix = 'Mui',
    autoComplete = false,
    autoHighlight = false,
    autoSelect = false,
    blurOnSelect = false,
    clearOnBlur = !props.freeSolo,
    clearOnEscape = false,
    componentName = 'useAutocomplete',
    defaultValue = props.multiple ? MULTIPLE_DEFAULT_VALUE : null,
    disableClearable = false,
    disableCloseOnSelect = false,
    disabled: disabledProp,
    disabledItemsFocusable = false,
    disableListWrap = false,
    filterOptions = defaultFilterOptions,
    filterSelectedOptions = false,
    freeSolo = false,
    getOptionDisabled,
    getOptionKey,
    getOptionLabel: getOptionLabelProp = defaultGetOptionLabel,
    getOptionValue: getOptionValueProp,
    groupBy,
    handleHomeEndKeys = !props.freeSolo,
    id: idProp,
    includeInputInList = false,
    inputValue: inputValueProp,
    isOptionEqualToValue: isOptionEqualToValueProp,
    multiple = false,
    onBeforeValueChange,
    onChange,
    onClose,
    onHighlightChange,
    onInputChange,
    onOpen,
    open: openProp,
    openOnFocus = false,
    options,
    readOnly = false,
    renderValue,
    resetHighlightOnMouseLeave = false,
    selectOnFocus = !props.freeSolo,
    value: valueProp,
  } = props;
  const [value, setValueState] = useControlled({
    controlled: valueProp,
    default: defaultValue,
    name: componentName,
  });
  const { getOptionValue, isOptionEqualToValue, isOptionSelected, getOptionFromValue, rememberSelectedOption } =
    useOptionValue({
      options,
      getOptionValue: getOptionValueProp,
      isOptionEqualToValue: isOptionEqualToValueProp,
      freeSolo,
      multiple,
      value,
    });
  const id = useId(idProp);
  let getOptionLabel = getOptionLabelProp;
  getOptionLabel = (option: any) => {
    const optionLabel = getOptionLabelProp(option);
    if (typeof optionLabel !== 'string') {
      return String(optionLabel);
    }
    return optionLabel;
  };
  const ignoreFocus = React.useRef(false);
  const firstFocus = React.useRef(true);
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  // Preserve user edits when an async option resolves, including edits back to an empty input.
  const inputValueEditedRef = React.useRef(false);
  const listboxRef = React.useRef<any>(null);
  // VoiceOver synthesises a spurious Backspace on the input after a chip
  // deletion moves DOM focus back to it. This flag suppresses that one event.
  const ignoreNextBackspaceRef = React.useRef(false);
  const windowLostFocus = React.useRef(false);
  const [anchorEl, setAnchorEl] = React.useState<any>(null);
  const [focusedItem, setFocusedItem] = React.useState(-1);
  const defaultHighlighted = autoHighlight ? 0 : -1;
  const highlightedIndexRef = React.useRef(defaultHighlighted);
  // Tracks how the current highlight was set:
  // - 'keyboard' — arrow keys, Home/End, PageUp/PageDown
  // - 'mouse'    — handleOptionMouseMove
  // - 'touch'    — handleOptionTouchStart
  // - null       — programmatic (autoHighlight, value sync)
  //
  // This lets handleBlur and the Enter handler distinguish intentional
  // interactions from incidental ones — e.g. autoSelect should not commit
  // a highlight that came from a casual mouse hover.
  const highlightReasonRef = React.useRef<'keyboard' | 'mouse' | 'touch' | null>(null);
  const touchScrolledRef = React.useRef(false);
  const isTouchRef = React.useRef(false);
  // Calculate the initial inputValue on mount only.
  // Lazy state ensures it doesn't update dynamically with defaultValue or value props.
  const [initialInputValue] = React.useState(() =>
    getInputValue(defaultValue ?? valueProp, multiple, getOptionLabel, undefined, getOptionFromValue),
  );
  const [inputValue, setInputValueState] = useControlled({
    controlled: inputValueProp,
    default: initialInputValue,
    name: componentName,
    state: 'inputValue',
  });
  const [focused, setFocused] = React.useState(false);
  const resetInputValue = React.useCallback(
    (event: any, newValue: any, reason: any) => {
      // Retain the current `inputValue` when no new option is selected and `clearOnBlur` is false.
      // In `multiple` mode, `newValue` is the next value array, so only length growth counts as a selection.
      const hasNewSelection = multiple ? value.length < newValue.length : newValue !== null;
      // A controlled single-value `freeSolo` reset to `null` should still clear the input.
      const shouldClearOnReset = reason === 'reset' && freeSolo && !multiple && newValue === null;
      if (!hasNewSelection && !clearOnBlur && !shouldClearOnReset) {
        return;
      }
      const newInputValue = getInputValue(newValue, multiple, getOptionLabel, renderValue, getOptionFromValue);
      inputValueEditedRef.current = false;
      if (inputValue === newInputValue) {
        return;
      }
      setInputValueState(newInputValue);
      if (onInputChange) {
        onInputChange(event, newInputValue, reason);
      }
    },
    [
      getOptionLabel,
      inputValue,
      multiple,
      onInputChange,
      setInputValueState,
      clearOnBlur,
      freeSolo,
      getOptionFromValue,
      value,
      renderValue,
    ],
  );
  const [open, setOpenState] = useControlled({
    controlled: openProp,
    default: false,
    name: componentName,
    state: 'open',
  });
  const [inputPristine, setInputPristine] = React.useState(true);
  const selectedOption = !multiple && value != null ? getOptionFromValue(value) : null;
  const hasSelectedOption = selectedOption !== null;
  const inputValueIsSelectedValue = selectedOption !== null && inputValue === getOptionLabel(selectedOption.option);
  const popupOpen = open && !readOnly;
  const filteredOptions = popupOpen
    ? filterOptions(
        options.filter((option: any) => {
          if (filterSelectedOptions && isOptionSelected(option)) {
            return false;
          }
          return true;
        }),
        // we use the empty string to manipulate `filterOptions` to not filter any options
        // i.e. the filter predicate always returns true
        {
          inputValue: inputValueIsSelectedValue && inputPristine ? '' : inputValue,
          getOptionLabel,
        },
      )
    : [];
  const previousProps = usePreviousProps({
    filteredOptions,
    value,
    inputValue,
    hasSelectedOption,
  });
  React.useEffect(() => {
    const valueChange = value !== previousProps.value;
    const shouldSyncResolvedOption =
      getOptionValueProp !== undefined &&
      previousProps.hasSelectedOption === false &&
      hasSelectedOption &&
      inputValue === '' &&
      !inputValueEditedRef.current;
    if (focused && !valueChange && !shouldSyncResolvedOption) {
      return;
    }
    // In freeSolo mode, reset after a value change or when async options resolve an untouched input.
    // Also prevent the initial default value of `null` from clearing controlled values.
    const shouldSkipFreeSoloReset =
      freeSolo && ((!valueChange && !shouldSyncResolvedOption) || (value == null && previousProps.value === undefined));
    if (shouldSkipFreeSoloReset) {
      return;
    }
    resetInputValue(null, value, 'reset');
  }, [
    value,
    resetInputValue,
    focused,
    previousProps.value,
    previousProps.hasSelectedOption,
    freeSolo,
    getOptionValueProp,
    hasSelectedOption,
    inputValue,
  ]);
  const listboxAvailable = open && filteredOptions.length > 0 && !readOnly;
  const focusItem = useEventCallback((itemToFocus: any) => {
    if (itemToFocus === -1) {
      inputRef.current.focus();
    } else {
      anchorEl.querySelector(`[data-item-index="${itemToFocus}"]`).focus();
    }
  });
  // Ensure the focusedItem is never inconsistent
  React.useEffect(() => {
    if (multiple && focusedItem > value.length - 1) {
      setFocusedItem(-1);
      focusItem(-1);
    }
  }, [value, multiple, focusedItem, focusItem]);
  function validOptionIndex(index: any, direction: any) {
    if (!listboxRef.current || index < 0 || index >= filteredOptions.length) {
      return -1;
    }
    let nextFocus = index;
    while (true) {
      const option = listboxRef.current.querySelector(`[data-option-index="${nextFocus}"]`);
      // Same logic as MenuList.js
      const nextFocusDisabled = disabledItemsFocusable
        ? false
        : !option || option.disabled || option.getAttribute('aria-disabled') === 'true';
      if (option && option.hasAttribute('tabindex') && !nextFocusDisabled) {
        // The next option is available
        return nextFocus;
      }
      // The next option is disabled, move to the next element.
      // with looped index
      if (direction === 'next') {
        nextFocus = (nextFocus + 1) % filteredOptions.length;
      } else {
        nextFocus = (nextFocus - 1 + filteredOptions.length) % filteredOptions.length;
      }
      // We end up with initial index, that means we don't have available options.
      // All of them are disabled
      if (nextFocus === index) {
        return -1;
      }
    }
  }
  const syncHighlightedIndexToDOM = useEventCallback(({ index, reason, preserveScroll = false }: any) => {
    // React can clear refs before pending passive effects run during unmount.
    // If both refs are gone, there is no DOM left to sync.
    if (inputRef.current == null && listboxRef.current == null) {
      return;
    }
    // does the index exist?
    if (index === -1) {
      inputRef.current.removeAttribute('aria-activedescendant');
    } else {
      inputRef.current.setAttribute('aria-activedescendant', `${id}-option-${index}`);
    }
    if (!listboxRef.current) {
      return;
    }
    const prev = listboxRef.current.querySelector(`[role="option"].${unstable_classNamePrefix}-focused`);
    if (prev) {
      prev.classList.remove(`${unstable_classNamePrefix}-focused`);
      prev.classList.remove(`${unstable_classNamePrefix}-focusVisible`);
      prev.removeAttribute('data-highlighted');
    }
    let listboxNode = listboxRef.current;
    if (listboxRef.current.getAttribute('role') !== 'listbox') {
      listboxNode = listboxRef.current.parentElement.querySelector('[role="listbox"]');
    }
    // "No results"
    if (!listboxNode) {
      return;
    }
    if (index === -1) {
      if (!preserveScroll) {
        listboxNode.scrollTop = 0;
      }
      return;
    }
    const option = listboxRef.current.querySelector(`[data-option-index="${index}"]`);
    if (!option) {
      return;
    }
    option.classList.add(`${unstable_classNamePrefix}-focused`);
    // UI SDK state attribute: the data twin of the focused class (arch stream gap 2).
    option.setAttribute('data-highlighted', '');
    if (reason === 'keyboard') {
      option.classList.add(`${unstable_classNamePrefix}-focusVisible`);
    }
    // Scroll active descendant into view.
    // Logic copied from https://www.w3.org/WAI/content-assets/wai-aria-practices/patterns/combobox/examples/js/select-only.js
    // In case of mouse clicks and touch (in mobile devices) we avoid scrolling the element and keep both behaviors same.
    // Consider this API instead once it has a better browser support:
    // .scrollIntoView({ scrollMode: 'if-needed', block: 'nearest' });
    if (listboxNode.scrollHeight > listboxNode.clientHeight && reason !== 'mouse' && reason !== 'touch') {
      const element = option;
      const scrollBottom = listboxNode.clientHeight + listboxNode.scrollTop;
      const elementBottom = element.offsetTop + element.offsetHeight;
      if (elementBottom > scrollBottom) {
        listboxNode.scrollTop = elementBottom - listboxNode.clientHeight;
      } else if (element.offsetTop - element.offsetHeight * (groupBy ? 1.3 : 0) < listboxNode.scrollTop) {
        listboxNode.scrollTop = element.offsetTop - element.offsetHeight * (groupBy ? 1.3 : 0);
      }
    }
  });
  const setHighlightedIndex = useEventCallback(({ event, index, reason, preserveScroll = false }: any) => {
    highlightedIndexRef.current = index;
    highlightReasonRef.current = reason ?? null;
    if (onHighlightChange && ['mouse', 'keyboard', 'touch'].includes(reason)) {
      onHighlightChange(event, index === -1 ? null : filteredOptions[index], reason);
    }
    syncHighlightedIndexToDOM({
      index,
      reason,
      preserveScroll,
    });
  });
  const setHighlightedIndexFromSync = useEventCallback(({ index }: any) => {
    highlightedIndexRef.current = index;
    syncHighlightedIndexToDOM({
      index,
      reason: highlightReasonRef.current,
    });
  });
  const changeHighlightedIndex = useEventCallback(
    ({ event, diff, direction = 'next', reason, preserveScroll }: any) => {
      if (!popupOpen) {
        return;
      }
      if (reason === 'keyboard') {
        touchScrolledRef.current = false;
        isTouchRef.current = false;
      }
      const getNextIndex = () => {
        const maxIndex = filteredOptions.length - 1;
        if (diff === 'reset') {
          return defaultHighlighted;
        }
        if (diff === 'start') {
          return 0;
        }
        if (diff === 'end') {
          return maxIndex;
        }
        const newIndex = highlightedIndexRef.current + diff;
        if (newIndex < 0) {
          if (newIndex === -1 && includeInputInList) {
            return -1;
          }
          if ((disableListWrap && highlightedIndexRef.current !== -1) || Math.abs(diff) > 1) {
            return 0;
          }
          return maxIndex;
        }
        if (newIndex > maxIndex) {
          if (newIndex === maxIndex + 1 && includeInputInList) {
            return -1;
          }
          if (disableListWrap || Math.abs(diff) > 1) {
            return maxIndex;
          }
          return 0;
        }
        return newIndex;
      };
      const nextIndex = validOptionIndex(getNextIndex(), direction);
      setHighlightedIndex({
        index: nextIndex,
        reason,
        event,
        preserveScroll,
      });
      // Sync the content of the input with the highlighted option.
      if (autoComplete && diff !== 'reset') {
        if (nextIndex === -1) {
          inputRef.current.value = inputValue;
        } else {
          const option = getOptionLabel(filteredOptions[nextIndex]);
          inputRef.current.value = option;
          // The portion of the selected suggestion that has not been typed by the user,
          // a completion string, appears inline after the input cursor in the textbox.
          const index = option.toLowerCase().indexOf(inputValue.toLowerCase());
          if (index === 0 && inputValue.length > 0) {
            inputRef.current.setSelectionRange(inputValue.length, option.length);
          }
        }
      }
    },
  );
  const filteredOptionsChanged = !areArraysSame({
    array1: previousProps.filteredOptions,
    array2: filteredOptions,
    parser: getOptionLabel,
  });
  const getPreviousHighlightedOptionIndex = () => {
    // Values may be mapped primitives, but getOptionLabel only accepts options.
    // Resolve both sides first and fall back to direct equality when either cannot be resolved.
    const isSameValue = (value1: any, value2: any) => {
      if (value1 == null || value2 == null) {
        return value1 === value2;
      }
      const resolved1 = getOptionFromValue(value1);
      const resolved2 = getOptionFromValue(value2);
      if (resolved1 === null || resolved2 === null) {
        return value1 === value2;
      }
      return getOptionLabel(resolved1.option) === getOptionLabel(resolved2.option);
    };
    if (
      highlightedIndexRef.current !== -1 &&
      !areArraysSame({
        array1: previousProps.filteredOptions,
        array2: filteredOptions,
        parser: getOptionLabel,
      }) &&
      previousProps.inputValue === inputValue &&
      (multiple
        ? value.length === previousProps.value.length &&
          previousProps.value.every((val: any, i: any) => isSameValue(value[i], val))
        : isSameValue(previousProps.value, value))
    ) {
      const previousHighlightedOption = previousProps.filteredOptions[highlightedIndexRef.current];
      if (previousHighlightedOption) {
        return filteredOptions.findIndex((option: any) => {
          return getOptionLabel(option) === getOptionLabel(previousHighlightedOption);
        });
      }
    }
    return -1;
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: MUI 9.5's dependency list, ported as-is.
  const syncHighlightedIndex = React.useCallback(() => {
    if (!popupOpen) {
      return;
    }
    // Check if the previously highlighted option still exists in the updated filtered options list and if the value and inputValue haven't changed
    // If it exists and the value and the inputValue haven't changed, just update its index, otherwise continue execution
    const previousHighlightedOptionIndex = getPreviousHighlightedOptionIndex();
    if (previousHighlightedOptionIndex !== -1) {
      // Keep the original highlight reason while re-syncing the DOM state.
      // The highlighted option still exists after the filteredOptions array changed
      // (e.g. async fetch returns new options while the user is mid-navigation),
      // so the original interaction reason (keyboard, mouse, etc.) still applies.
      setHighlightedIndexFromSync({
        index: previousHighlightedOptionIndex,
      });
      return;
    }
    const valueItem = multiple ? value[0] : value;
    // The popup is empty, reset
    if (filteredOptions.length === 0 || valueItem == null) {
      // Preserve scroll when new options are appended without changing the current filter.
      const isAppendOnly =
        filteredOptionsChanged &&
        previousProps.inputValue === inputValue &&
        previousProps.filteredOptions?.length > 0 &&
        filteredOptions.length > previousProps.filteredOptions.length &&
        previousProps.filteredOptions.every(
          (option: any, index: any) => getOptionLabel(option) === getOptionLabel(filteredOptions[index]),
        );
      changeHighlightedIndex({
        diff: 'reset',
        preserveScroll: isAppendOnly,
      });
      return;
    }
    if (!listboxRef.current) {
      return;
    }
    // Synchronize the value with the highlighted index
    if (valueItem != null) {
      const currentOption = filteredOptions[highlightedIndexRef.current];
      // Keep the current selected highlight while the popup stays open;
      // on reopen, resync from the selected value.
      if (
        multiple &&
        currentOption &&
        value.findIndex((val: any) => isOptionEqualToValue(currentOption, val)) !== -1 &&
        previousProps.filteredOptions?.length > 0
      ) {
        setHighlightedIndexFromSync({
          index: highlightedIndexRef.current,
        });
        return;
      }
      const itemIndex = filteredOptions.findIndex((optionItem: any) => isOptionEqualToValue(optionItem, valueItem));
      if (itemIndex === -1) {
        changeHighlightedIndex({
          diff: 'reset',
        });
      } else {
        setHighlightedIndex({
          index: itemIndex,
        });
      }
      return;
    }
    // Prevent the highlighted index to leak outside the boundaries.
    if (highlightedIndexRef.current >= filteredOptions.length - 1) {
      setHighlightedIndex({
        index: filteredOptions.length - 1,
      });
      return;
    }
    // Restore the focus to the previous index.
    setHighlightedIndex({
      index: highlightedIndexRef.current,
    });
    // Ignore filteredOptions (and options, isOptionEqualToValue, getOptionLabel) not to break the scroll position
  }, [
    // Only sync the highlighted index when the option switch between empty and not
    filteredOptions.length,
    // Don't sync the highlighted index with the value when multiple
    multiple ? false : value,
    changeHighlightedIndex,
    setHighlightedIndex,
    setHighlightedIndexFromSync,
    popupOpen,
    inputValue,
    multiple,
  ]);
  const handleListboxRef = useEventCallback((node: any) => {
    setRef(listboxRef, node);
    if (!node) {
      return;
    }
    syncHighlightedIndex();
  });
  React.useEffect(() => {
    if (filteredOptionsChanged || (popupOpen && !disableCloseOnSelect)) {
      syncHighlightedIndex();
    }
  }, [syncHighlightedIndex, filteredOptionsChanged, popupOpen, disableCloseOnSelect]);
  // Listen for browser window blur to detect when the user switches tabs or windows.
  // This helps prevent the popup from reopening automatically when the window regains focus.
  React.useEffect(() => {
    if (typeof window === 'undefined') {
      return undefined;
    }
    const handleWindowBlur = () => {
      windowLostFocus.current = true;
    };
    window.addEventListener('blur', handleWindowBlur);
    return () => {
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, []);
  const handleOpen = (event: any) => {
    if (open) {
      return;
    }
    setOpenState(true);
    setInputPristine(true);
    isTouchRef.current = false;
    if (onOpen) {
      onOpen(event);
    }
  };
  const handleClose = (event: any, reason: any) => {
    if (!open) {
      return;
    }
    setOpenState(false);
    touchScrolledRef.current = false;
    highlightReasonRef.current = null;
    if (onClose) {
      onClose(event, reason);
    }
  };
  const hasValueChanged = (newValue: any) =>
    multiple
      ? value.length !== newValue.length || !value.every((item: any, index: number) => item === newValue[index])
      : value !== newValue;
  const allowsValueChange = (event: any, newValue: any, reason: string, details?: { option: any }) =>
    !hasValueChanged(newValue) || onBeforeValueChange?.(event, newValue, reason, details) !== false;
  const commitValue = (event: any, newValue: any, reason: string, details?: { option: any }) => {
    if (!hasValueChanged(newValue)) return;
    onChange?.(event, newValue, reason, details);
    setValueState(newValue);
  };
  const handleValue = (event: any, newValue: any, reason: string, details?: { option: any }) => {
    if (!allowsValueChange(event, newValue, reason, details)) return false;
    commitValue(event, newValue, reason, details);
    return true;
  };
  // State stores mapped values; change details expose the raw option when it can be resolved.
  const getRemovalDetails = (valueToRemove: any) => {
    const resolved = getOptionFromValue(valueToRemove);
    return resolved === null
      ? undefined
      : {
          option: resolved.option,
        };
  };
  const selectNewValue = (event: any, option: any, reasonProp: any = 'selectOption', origin: any = 'options') => {
    let reason = reasonProp;
    // Options produce mapped values; free-solo input remains the string entered by the user.
    const optionValue = origin === 'options' ? getOptionValue(option) : option;
    let newValue = optionValue;
    if (multiple) {
      newValue = Array.isArray(value) ? value.slice() : [];
      const itemIndex =
        getOptionValueProp !== undefined && origin === 'freeSolo'
          ? newValue.indexOf(optionValue)
          : newValue.findIndex((valueItem: any) => isOptionEqualToValue(option, valueItem));
      if (itemIndex === -1) {
        newValue.push(optionValue);
      } else if (origin !== 'freeSolo') {
        newValue.splice(itemIndex, 1);
        reason = 'removeOption';
      }
    }
    const details = { option };
    if (!allowsValueChange(event, newValue, reason, details)) return;

    // Remember the selected option if it comes from the available options and is not being removed.
    if (origin === 'options' && reason !== 'removeOption') {
      rememberSelectedOption(option, optionValue);
    }
    resetInputValue(event, newValue, reason);
    commitValue(event, newValue, reason, details);
    if (!disableCloseOnSelect && (!event || (!event.ctrlKey && !event.metaKey))) {
      handleClose(event, reason);
    }
    if (
      blurOnSelect === true ||
      (blurOnSelect === 'touch' && isTouchRef.current) ||
      (blurOnSelect === 'mouse' && !isTouchRef.current)
    ) {
      inputRef.current.blur();
    }
  };
  function validItemIndex(index: any, direction: any) {
    if (index === -1) {
      return -1;
    }
    let nextFocus = index;
    while (true) {
      // Out of range
      if ((direction === 'next' && nextFocus === value.length) || (direction === 'previous' && nextFocus === -1)) {
        return -1;
      }
      const option = anchorEl.querySelector(`[data-item-index="${nextFocus}"]`);
      // Same logic as MenuList.js
      if (
        !option ||
        !option.hasAttribute('tabindex') ||
        option.disabled ||
        option.getAttribute('aria-disabled') === 'true'
      ) {
        nextFocus += direction === 'next' ? 1 : -1;
      } else {
        return nextFocus;
      }
    }
  }
  const handleFocusItem = (event: any, direction: any) => {
    if (!multiple) {
      return;
    }
    if (inputValue === '') {
      handleClose(event, 'toggleInput');
    }
    let nextItem = focusedItem;
    // When moving focus from the input to tags with ArrowLeft,
    // always jump to the last tag (if any) from the input.
    if (focusedItem === -1 && direction === 'previous') {
      nextItem = value.length - 1;
      // In freeSolo, clear any draft text so it doesn't "come back" later.
      if (freeSolo && inputValue !== '') {
        setInputValueState('');
        if (onInputChange) {
          onInputChange(event, '', 'reset');
        }
      }
    } else {
      nextItem += direction === 'next' ? 1 : -1;
      if (nextItem < 0) {
        nextItem = 0;
      }
      if (nextItem === value.length) {
        nextItem = -1;
      }
    }
    nextItem = validItemIndex(nextItem, direction);
    setFocusedItem(nextItem);
    focusItem(nextItem);
  };
  const handleClear = (event: any) => {
    const next = multiple ? [] : null;
    if (!allowsValueChange(event, next, 'clear')) return;
    inputValueEditedRef.current = true;
    setInputValueState('');
    if (onInputChange) {
      onInputChange(event, '', 'clear');
    }
    commitValue(event, next, 'clear');
  };
  const handleKeyDown = (other: any) => (event: any) => {
    if (other.onKeyDown) {
      other.onKeyDown(event);
    }
    if (event.defaultMuiPrevented) {
      return;
    }
    if (focusedItem !== -1 && !['ArrowLeft', 'ArrowRight'].includes(event.key)) {
      setFocusedItem(-1);
      focusItem(-1);
    }
    // Wait until IME is settled.
    if (event.which !== 229) {
      switch (event.key) {
        case 'Home':
          if (popupOpen && handleHomeEndKeys) {
            // Prevent scroll of the page
            event.preventDefault();
            changeHighlightedIndex({
              diff: 'start',
              direction: 'next',
              reason: 'keyboard',
              event,
            });
          }
          break;
        case 'End':
          if (popupOpen && handleHomeEndKeys) {
            // Prevent scroll of the page
            event.preventDefault();
            changeHighlightedIndex({
              diff: 'end',
              direction: 'previous',
              reason: 'keyboard',
              event,
            });
          }
          break;
        case 'PageUp':
          // Prevent scroll of the page
          event.preventDefault();
          changeHighlightedIndex({
            diff: -pageSize,
            direction: 'previous',
            reason: 'keyboard',
            event,
          });
          handleOpen(event);
          break;
        case 'PageDown':
          // Prevent scroll of the page
          event.preventDefault();
          changeHighlightedIndex({
            diff: pageSize,
            direction: 'next',
            reason: 'keyboard',
            event,
          });
          handleOpen(event);
          break;
        case 'ArrowDown':
          // Prevent cursor move
          event.preventDefault();
          changeHighlightedIndex({
            diff: 1,
            direction: 'next',
            reason: 'keyboard',
            event,
          });
          handleOpen(event);
          break;
        case 'ArrowUp':
          // Prevent cursor move
          event.preventDefault();
          changeHighlightedIndex({
            diff: -1,
            direction: 'previous',
            reason: 'keyboard',
            event,
          });
          handleOpen(event);
          break;
        case 'ArrowLeft': {
          const input = inputRef.current;
          // Only handle ArrowLeft when the caret is at the start of the input.
          // Otherwise let the browser move the caret normally.
          const caretAtStart = input && input.selectionStart === 0 && input.selectionEnd === 0;
          if (!caretAtStart) {
            // Let the browser handle normal cursor movement
            return;
          }
          // Single-value rendering: move focus from input to the single tag.
          if (!multiple && renderValue && value != null) {
            // Moving from input to single tag; clear freeSolo draft text,
            // so it doesn't reappear when we move back.
            if (freeSolo && inputValue !== '') {
              setInputValueState('');
              if (onInputChange) {
                onInputChange(event, '', 'reset');
              }
            }
            setFocusedItem(0);
            focusItem(0);
          } else {
            // Multi-value: delegate to tag navigation helper.
            handleFocusItem(event, 'previous');
          }
          break;
        }
        case 'ArrowRight':
          if (!multiple && renderValue) {
            setFocusedItem(-1);
            focusItem(-1);
          } else {
            handleFocusItem(event, 'next');
          }
          break;
        case 'Enter': {
          // In freeSolo, once the user has typed new text, Enter should commit that text instead
          // of treating a programmatic highlight as an intentional selection. Programmatic
          // highlights include autoHighlight and syncHighlightedIndex matching a previous value.
          const hasProgrammaticHighlight =
            popupOpen && highlightedIndexRef.current !== -1 && highlightReasonRef.current === null;
          const shouldCommitFreeSoloOverProgrammaticHighlight = freeSolo && !inputPristine && hasProgrammaticHighlight;
          const shouldSelectHighlighted = !freeSolo || inputPristine || !hasProgrammaticHighlight;
          const shouldPreventSubmitAfterFreeSoloCommit =
            shouldCommitFreeSoloOverProgrammaticHighlight && !touchScrolledRef.current;
          if (
            highlightedIndexRef.current !== -1 &&
            popupOpen &&
            shouldSelectHighlighted &&
            // After a touch-scroll the highlight is stale (the user scrolled
            // past it), so skip selection until the next deliberate interaction.
            !touchScrolledRef.current
          ) {
            const option = filteredOptions[highlightedIndexRef.current];
            const disabled = getOptionDisabled ? getOptionDisabled(option) : false;
            // Avoid early form validation, let the end-users continue filling the form.
            event.preventDefault();
            if (disabled) {
              return;
            }
            selectNewValue(event, option, 'selectOption');
            // Move the selection to the end.
            if (autoComplete) {
              inputRef.current.setSelectionRange(inputRef.current.value.length, inputRef.current.value.length);
            }
          } else if (freeSolo && inputValue !== '' && inputValueIsSelectedValue === false) {
            if (multiple || shouldPreventSubmitAfterFreeSoloCommit) {
              // Allow people to commit the freeSolo value before they submit the form.
              event.preventDefault();
            }
            selectNewValue(event, inputValue, 'createOption', 'freeSolo');
          } else if (popupOpen && touchScrolledRef.current) {
            // The highlight is stale from a touch-scroll - close without selecting.
            event.preventDefault();
            // This happens on Enter, but re-using "escape" as the closest `AutocompleteCloseReason`
            // to avoid creating a new reason
            handleClose(event, 'escape');
          }
          break;
        }
        case 'Escape':
          if (popupOpen) {
            // Avoid Opera to exit fullscreen mode.
            event.preventDefault();
            // Avoid the Modal to handle the event.
            event.stopPropagation();
            handleClose(event, 'escape');
          } else if (clearOnEscape && (inputValue !== '' || (multiple && value.length > 0) || renderValue)) {
            // Avoid Opera to exit fullscreen mode.
            event.preventDefault();
            // Avoid the Modal to handle the event.
            event.stopPropagation();
            handleClear(event);
          }
          break;
        case 'Backspace':
          // Remove the value on the left of the "cursor"
          if (ignoreNextBackspaceRef.current) {
            ignoreNextBackspaceRef.current = false;
            break;
          }
          if (multiple && !readOnly && inputValue === '' && value.length > 0) {
            const index = focusedItem === -1 ? value.length - 1 : focusedItem;
            const newValue = value.slice();
            newValue.splice(index, 1);
            const changed = handleValue(event, newValue, 'removeOption', getRemovalDetails(value[index]));
            if (changed && focusedItem !== -1) {
              // Suppress the spurious Backspace VoiceOver synthesises on the
              // input after focus returns to it. Clear it shortly after
              // deletion so a later real Backspace is not ignored if the
              // synthetic follow-up event never arrives.
              ignoreNextBackspaceRef.current = true;
              setTimeout(() => {
                if (ignoreNextBackspaceRef.current) {
                  ignoreNextBackspaceRef.current = false;
                }
              }, 0);
            }
          }
          if (!multiple && renderValue && !readOnly && inputValue === '') {
            handleValue(event, null, 'removeOption', getRemovalDetails(value));
          }
          break;
        case 'Delete':
          // Remove the value on the right of the "cursor"
          if (multiple && !readOnly && inputValue === '' && value.length > 0 && focusedItem !== -1) {
            const index = focusedItem;
            const newValue = value.slice();
            newValue.splice(index, 1);
            handleValue(event, newValue, 'removeOption', getRemovalDetails(value[index]));
          }
          if (!multiple && renderValue && !readOnly && inputValue === '') {
            // Single-value rendering: Delete on empty input removes
            // the single rendered option, same "removeOption" reason as multiple.
            handleValue(event, null, 'removeOption', getRemovalDetails(value));
          }
          break;
        default:
      }
    }
  };
  const handleFocus = (event: any) => {
    setFocused(true);
    // When focusing the input, ensure any previously focused item (chip)
    // is cleared so the input receives the visible caret and the
    // input-focused styling is applied.
    if (focusedItem !== -1) {
      setFocusedItem(-1);
      // Ensure DOM focus lands on the input
      focusItem(-1);
    }
    // If the window previously lost focus while the popup was open,
    // ignore this focus event to prevent unintended reopening.
    // Reset the flag so normal focus behavior resumes.
    if (windowLostFocus.current) {
      windowLostFocus.current = false;
      return;
    }
    if (openOnFocus && !ignoreFocus.current) {
      handleOpen(event);
    }
  };
  const handleBlur = (event?: any) => {
    // Ignore the event when using the scrollbar with IE 11
    if (unstable_isActiveElementInListbox(listboxRef)) {
      inputRef.current.focus();
      return;
    }
    setFocused(false);
    firstFocus.current = true;
    ignoreFocus.current = false;
    // Auto-select the highlighted option on blur, but only if the highlight
    // came from keyboard navigation or was set programmatically (autoHighlight).
    // Mouse hover and touch should not trigger selection — the user may have
    // moved the pointer over an option without intending to commit to it.
    if (
      autoSelect &&
      highlightedIndexRef.current !== -1 &&
      popupOpen &&
      highlightReasonRef.current !== 'mouse' &&
      highlightReasonRef.current !== 'touch'
    ) {
      selectNewValue(event, filteredOptions[highlightedIndexRef.current], 'blur');
    } else if (autoSelect && freeSolo && inputValue !== '') {
      selectNewValue(event, inputValue, 'blur', 'freeSolo');
    } else if (clearOnBlur) {
      resetInputValue(event, value, 'blur');
    }
    handleClose(event, 'blur');
  };
  const handleInputChange = (event: any) => {
    const newValue = event.target.value;
    // In single-select text mode, deleting the last character also clears the selected value.
    const clearsSelection = newValue === '' && !disableClearable && !multiple && !renderValue;
    if (clearsSelection && !allowsValueChange(event, null, 'clear')) return;
    const valueChanged = inputValue !== newValue;
    if (valueChanged) {
      inputValueEditedRef.current = true;
      setInputValueState(newValue);
      touchScrolledRef.current = false;
      if (onInputChange) {
        onInputChange(event, newValue, 'input');
      }
    }
    if (clearsSelection) commitValue(event, null, 'clear');
    if (newValue !== '') handleOpen(event);
    // Called after handleOpen so it overrides handleOpen's setInputPristine(true)
    // when the first keystroke also opens the popup.
    if (valueChanged) {
      setInputPristine(false);
    }
  };
  const handleOptionMouseMove = (event: any) => {
    const index = Number(event.currentTarget.getAttribute('data-option-index'));
    if (highlightedIndexRef.current !== index) {
      setHighlightedIndex({
        event,
        index,
        reason: 'mouse',
      });
    } else {
      // The option is already highlighted (e.g. programmatically via autoHighlight),
      // but the user moved the mouse over it — mark as mouse-initiated so
      // autoSelect on blur correctly treats this as incidental hover.
      highlightReasonRef.current = 'mouse';
    }
    // Don't clear the touch-scroll guard while touch state is still latched.
    // After a touch gesture, browsers may fire compatibility mousemove
    // events; if those cleared the guard immediately, later compat events in
    // the same sequence could be misclassified as a real mouse interaction.
    // Touch state is cleared by the next deliberate interaction
    // (keyboard nav, handleOptionClick, or handleOpen).
    if (!isTouchRef.current) {
      touchScrolledRef.current = false;
    }
  };
  const handleListboxMouseLeave = (event: any) => {
    if (
      !resetHighlightOnMouseLeave ||
      highlightedIndexRef.current === -1 ||
      highlightReasonRef.current !== 'mouse' ||
      isTouchRef.current
    ) {
      return;
    }
    setHighlightedIndex({
      event,
      index: -1,
      reason: 'mouse',
      preserveScroll: true,
    });
  };
  const handleOptionTouchStart = (event: any) => {
    touchScrolledRef.current = false;
    setHighlightedIndex({
      event,
      index: Number(event.currentTarget.getAttribute('data-option-index')),
      reason: 'touch',
    });
    isTouchRef.current = true;
  };
  const handleOptionClick = (event: any) => {
    const index = Number(event.currentTarget.getAttribute('data-option-index'));
    selectNewValue(event, filteredOptions[index], 'selectOption');
    isTouchRef.current = false;
  };
  const handleItemDelete = (index: any) => (event: any) => {
    const newValue = value.slice();
    newValue.splice(index, 1);
    handleValue(event, newValue, 'removeOption', getRemovalDetails(value[index]));
  };
  const handleSingleItemDelete = (event: any) => {
    handleValue(event, null, 'removeOption', getRemovalDetails(value));
  };
  const handlePopupIndicator = (event: any) => {
    if (open) {
      handleClose(event, 'toggleInput');
    } else {
      handleOpen(event);
    }
  };
  // Prevent input blur when interacting with the combobox
  const handleMouseDown = (event: any) => {
    // Prevent focusing the input if click is anywhere outside the Autocomplete
    if (!contains(event.currentTarget, event.target)) {
      return;
    }
    // Don't interfere with interactions outside the input area (e.g. helper text)
    if (anchorEl && !contains(anchorEl, event.target)) {
      return;
    }
    if (event.target.getAttribute('id') !== id) {
      event.preventDefault();
    }
  };
  // Focus the input when interacting with the combobox
  const handleClick = (event: any) => {
    // Prevent focusing the input if click is anywhere outside the Autocomplete
    if (!contains(event.currentTarget, event.target)) {
      return;
    }
    // Don't interfere with interactions outside the input area (e.g. helper text)
    if (anchorEl && !contains(anchorEl, event.target)) {
      return;
    }
    inputRef.current.focus();
    if (selectOnFocus && firstFocus.current && inputRef.current.selectionEnd - inputRef.current.selectionStart === 0) {
      inputRef.current.select();
    }
    firstFocus.current = false;
  };
  const handleInputMouseDown = (event: any) => {
    if (
      !disabledProp &&
      (inputValue === '' || !open) &&
      // Only handle event when the main button is pressed (left click).
      event.button === 0
    ) {
      handlePopupIndicator(event);
    }
  };
  let dirty = freeSolo && inputValue.length > 0;
  dirty = dirty || (multiple ? value.length > 0 : value !== null);
  let groupedOptions = filteredOptions;
  if (groupBy) {
    groupedOptions = filteredOptions.reduce((acc: any, option: any, index: any) => {
      const group = groupBy(option);
      if (acc.length > 0 && acc[acc.length - 1].group === group) {
        acc[acc.length - 1].options.push(option);
      } else {
        acc.push({
          key: index,
          index,
          group,
          options: [option],
        });
      }
      return acc;
    }, []);
  }
  if (disabledProp && focused) {
    handleBlur();
  }
  return {
    getRootProps: (other: any = {}) => ({
      ...other,
      onKeyDown: handleKeyDown(other),
      onMouseDown: handleMouseDown,
      onClick: handleClick,
    }),
    getInputLabelProps: () => ({
      id: `${id}-label`,
      htmlFor: id,
    }),
    getInputProps: () => ({
      id,
      value: inputValue,
      onBlur: handleBlur,
      onFocus: handleFocus,
      onChange: handleInputChange,
      onMouseDown: handleInputMouseDown,
      // if open then this is handled imperatively so don't let react override
      // only have an opinion about this when closed
      'aria-activedescendant': popupOpen ? '' : null,
      'aria-autocomplete': autoComplete ? 'both' : 'list',
      'aria-controls': listboxAvailable ? `${id}-listbox` : undefined,
      'aria-expanded': listboxAvailable,
      // Disable browser's suggestion that might overlap with the popup.
      // Handle autocomplete but not autofill.
      autoComplete: 'off',
      ref: inputRef,
      autoCapitalize: 'none',
      spellCheck: 'false',
      role: 'combobox',
      disabled: disabledProp,
    }),
    getClearProps: () => ({
      tabIndex: -1,
      type: 'button',
      onClick: (event: any) => {
        ignoreFocus.current = true;
        handleClear(event);
      },
    }),
    getItemProps: ({ index = 0 }: any = {}) => ({
      ...(multiple && {
        key: index,
      }),
      'data-item-index': index,
      tabIndex: -1,
      onFocus: () => {
        // If focus on the item doesn't come from keyboard events, we update the state via onFocus.
        if (focusedItem !== index) {
          setFocusedItem(index);
        }
      },
      ...(!readOnly && {
        onDelete: multiple ? handleItemDelete(index) : handleSingleItemDelete,
      }),
    }),
    getPopupIndicatorProps: () => ({
      tabIndex: -1,
      type: 'button',
      onClick: handlePopupIndicator,
    }),
    getListboxProps: (other: any = {}) => ({
      ...other,
      role: 'listbox',
      id: `${id}-listbox`,
      'aria-labelledby': `${id}-label`,
      'aria-multiselectable': multiple || undefined,
      ref: handleListboxRef,
      onMouseDown: (event: any) => {
        other.onMouseDown?.(event);
        if (event.defaultMuiPrevented) {
          return;
        }
        // Prevent blur
        event.preventDefault();
      },
      onScroll: (event: any) => {
        other.onScroll?.(event);
        if (event.defaultMuiPrevented) {
          return;
        }
        if (isTouchRef.current) {
          touchScrolledRef.current = true;
        }
      },
      onMouseLeave: (event: any) => {
        other.onMouseLeave?.(event);
        if (event.defaultMuiPrevented) {
          return;
        }
        handleListboxMouseLeave(event);
      },
    }),
    getOptionFromValue,
    getOptionProps: ({ index, option }: any) => {
      const selected = isOptionSelected(option);
      const disabled = getOptionDisabled ? getOptionDisabled(option) : false;
      return {
        key: getOptionKey?.(option) ?? getOptionLabel(option),
        tabIndex: -1,
        role: 'option',
        id: `${id}-option-${index}`,
        onMouseMove: handleOptionMouseMove,
        onClick: handleOptionClick,
        onTouchStart: handleOptionTouchStart,
        'data-option-index': index,
        'aria-disabled': disabled,
        'aria-selected': selected,
        // UI SDK state attributes (present-or-absent), next to the ARIA ones.
        'data-selected': selected ? '' : undefined,
        'data-disabled': disabled ? '' : undefined,
      };
    },
    id,
    inputValue,
    value,
    dirty,
    expanded: popupOpen && anchorEl,
    popupOpen,
    focused: focused || focusedItem !== -1,
    anchorEl,
    setAnchorEl,
    focusedItem,
    groupedOptions,
  };
}
export default useAutocomplete;
