/**
 * Vanguard 5.0 change contract (parity wave 0). Same shape as ui-sdk's `ChangeDetails`
 * (vercel-labs/ui @ 12379238, packages/core/src/foundation/kernel/details.ts): every `on<Key>Change`
 * callback receives the new value first and these details second.
 *
 * Framework-free: no React import. `event` is the native DOM event, as in ui-sdk, never a React
 * synthetic event. Nothing in Vanguard uses this file yet; components adopt it in wave 1.
 */

/** How the user caused a change. For analytics and focus choices, never for behaviour. */
export type ChangeSource = 'mouse' | 'touch' | 'pen' | 'keyboard' | 'virtual' | 'programmatic' | 'agent';

/**
 * The subset of ui-sdk's reason vocabulary that Vanguard's components can report, with the DOM event
 * behind each. A component's callback narrows this to its own union (for example `MenuOpenChangeReason`).
 */
export type ReasonVocabulary = {
  /** Click, tap, Enter or Space on the part that opens, closes or toggles. */
  'trigger-press': MouseEvent | KeyboardEvent | TouchEvent;
  /** The pointer rested on a trigger, or left it, with hover opening. */
  'trigger-hover': PointerEvent;
  /** Keyboard focus reached a trigger that opens on focus. */
  'trigger-focus': FocusEvent;
  /** A member of a collection was chosen: a menu item, a tab, a radio, an option. */
  'item-press': MouseEvent | KeyboardEvent;
  /** A Close part was pressed. */
  'close-press': MouseEvent | KeyboardEvent | SubmitEvent;
  /** A single-element control was pressed: a checkbox, a switch, a toggle. */
  press: MouseEvent | KeyboardEvent;
  /** Arrow, Home or End keys moved the selection, or typing picked an item. */
  'list-navigation': KeyboardEvent;
  /** A press outside the layer (MUI: `backdropClick`, Snackbar `clickaway`). */
  'outside-press': MouseEvent;
  /** Escape (MUI: `escapeKeyDown`). */
  'escape-key': KeyboardEvent;
  /** Focus left the layer, or Tab moved it out (MUI: `tabKeyDown`, `blur`). */
  'focus-out': FocusEvent | KeyboardEvent;
  /** A Clear part was pressed. */
  'clear-press': MouseEvent | KeyboardEvent;
  /** Typing, pasting or dropping changed a text field's value. */
  'input-change': Event;
  /** Enter, or leaving the field, committed what was typed. */
  'input-commit': FocusEvent | KeyboardEvent;
  /** A chip's remove part was pressed, or Backspace removed a chip. */
  'remove-press': MouseEvent | KeyboardEvent;
  /** Arrow, Page Up/Down, Home or End stepped a slider. */
  'step-key': KeyboardEvent;
  /** A press on a slider's track moved the nearest thumb there. */
  'track-press': PointerEvent | TouchEvent;
  /** A slider thumb was dragged. */
  drag: PointerEvent | TouchEvent;
  /** A pagination's Previous / Next / First / Last part was pressed. */
  'previous-press': MouseEvent | KeyboardEvent;
  'next-press': MouseEvent | KeyboardEvent;
  'first-press': MouseEvent | KeyboardEvent;
  'last-press': MouseEvent | KeyboardEvent;
  /** A duration ran out, like a snackbar's auto-hide. */
  timeout: undefined;
  /** A form reset. */
  reset: undefined;
  /** A controller or imperative call. */
  imperative: undefined;
};

export type ChangeReason = keyof ReasonVocabulary;

/** The DOM event a reason reports; any `Event` for reasons outside the vocabulary. */
export type EventOf<Reason extends string> = Reason extends ChangeReason ? ReasonVocabulary[Reason] : Event;

/** What every `on<Key>Change` callback receives after the new value. Checking `reason` narrows `event`. */
export type ChangeDetails<Reason extends string = string> = Reason extends unknown
  ? {
      /** Why it changed, like `'escape-key'`. */
      reason: Reason;
      /** The native DOM event behind it. Undefined for imperative changes and cascades. */
      event?: EventOf<Reason>;
      /** How the user caused it. */
      source: ChangeSource;
      /** Stops the change. A controlled component ignores it, since the next value comes from the caller. */
      cancel: () => void;
      /** Whether `cancel()` was called. */
      readonly canceled: boolean;
    }
  : never;

/** `value` / `defaultValue` / `onValueChange` (Input, Select, Tabs, Slider, ToggleButtonGroup, …). */
export type ValueChangeHandler<Value, Details = ChangeDetails> = (value: Value, details: Details) => void;
/** `checked` / `defaultChecked` / `onCheckedChange` (CheckBox, Switch). */
export type CheckedChangeHandler<Details = ChangeDetails> = (checked: boolean, details: Details) => void;
/** `pressed` / `defaultPressed` / `onPressedChange` (ToggleButton). */
export type PressedChangeHandler<Details = ChangeDetails> = (pressed: boolean, details: Details) => void;
/** `open` / `defaultOpen` / `onOpenChange` (Menu, Collapse, DropdownMenu, PopoverModal, Snackbar). */
export type OpenChangeHandler<Details = ChangeDetails> = (open: boolean, details: Details) => void;
/** `page` / `defaultPage` / `onPageChange` (Pagination; ui-sdk keeps `page`, not `value`). */
export type PageChangeHandler<Details = ChangeDetails> = (page: number, details: Details) => void;

/** MUI-era reason strings (4.x callbacks) → the ui-sdk vocabulary 5.0 reports. */
export const LEGACY_REASON_TO_CHANGE_REASON: Readonly<Record<string, ChangeReason>> = {
  escapeKeyDown: 'escape-key',
  backdropClick: 'outside-press',
  clickaway: 'outside-press',
  tabKeyDown: 'focus-out',
  blur: 'focus-out',
  toggleInput: 'trigger-press',
  selectOption: 'item-press',
  removeOption: 'remove-press',
  createOption: 'input-commit',
  clear: 'clear-press',
  timeout: 'timeout',
};

/** Builds the details object a component hands to its callback; `cancel()` flips `canceled`. */
export const createChangeDetails = <Reason extends string>(
  reason: Reason,
  options: { event?: EventOf<Reason>; source?: ChangeSource } = {},
): ChangeDetails<Reason> => {
  let canceled = false;
  const details = {
    reason,
    event: options.event,
    source: options.source ?? 'programmatic',
    cancel: () => {
      canceled = true;
    },
    get canceled() {
      return canceled;
    },
  };
  return details as unknown as ChangeDetails<Reason>;
};

const sourceOf = (event: Event | undefined): ChangeSource => {
  if (!event) return 'programmatic';
  const pointerType = (event as PointerEvent).pointerType;
  if (pointerType === 'mouse' || pointerType === 'touch' || pointerType === 'pen') return pointerType;
  if (typeof TouchEvent !== 'undefined' && event instanceof TouchEvent) return 'touch';
  if (typeof KeyboardEvent !== 'undefined' && event instanceof KeyboardEvent) return 'keyboard';
  if (typeof MouseEvent !== 'undefined' && event instanceof MouseEvent) return 'mouse';
  return 'virtual';
};

/**
 * Details for a change a component reports from an event it handled: a MUI-era reason is mapped to the 5.0 vocabulary,
 * a React synthetic event is unwrapped to its native event (ui-sdk reports the DOM event), the source is inferred.
 */
export const detailsFromEvent = <Reason extends string>(
  reason: Reason,
  event?: Event | { nativeEvent: Event },
): ChangeDetails<string> => {
  const native = event && 'nativeEvent' in event ? event.nativeEvent : (event as Event | undefined);
  const mapped = LEGACY_REASON_TO_CHANGE_REASON[reason] ?? reason;
  return createChangeDetails(mapped, { event: native as never, source: sourceOf(native) });
};

/** Details of a component that cannot stop a change (it commits before reporting): no `cancel` / `canceled`. */
export type NonCancelableChangeDetails<Reason extends string = string> = Reason extends unknown
  ? Omit<ChangeDetails<Reason>, 'cancel' | 'canceled'>
  : never;

export const withoutCancel = <Reason extends string>(
  details: ChangeDetails<Reason>,
): NonCancelableChangeDetails<Reason> =>
  ({ reason: details.reason, event: details.event, source: details.source }) as NonCancelableChangeDetails<Reason>;
