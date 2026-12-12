import { mergeSlotProps } from '../merge-slot-props';
import type { VanguardTextFieldProps } from '../mui-legacy-props';

type Bag = Record<string, unknown>;
type Slot = Bag | ((ownerState: Bag) => Bag) | undefined;
type Merge = (defaults: Bag, consumer: Bag) => Bag;
type Handler = (...args: unknown[]) => unknown;

const asSlot = (value: unknown) => value as Slot;
const asBag = (value: unknown) => (value ?? {}) as Bag;
const mergeBag: Merge = (defaults, consumer) => mergeSlotProps(consumer, defaults) as Bag;

const mergeSlot = (defaults: Slot, consumer: Slot, merge: Merge = mergeBag): Slot => {
  if (!defaults && !consumer) return undefined;
  if (typeof defaults !== 'function' && typeof consumer !== 'function') {
    return merge(defaults ?? {}, consumer ?? {});
  }
  return (state) => {
    const own = typeof defaults === 'function' ? defaults(state) : defaults;
    const external = typeof consumer === 'function' ? consumer({ ...state, ...own }) : consumer;
    return merge(own ?? {}, external ?? {});
  };
};

export const chainTextFieldHandler = <Args extends unknown[]>(
  own: (...args: Args) => void,
  consumer?: (...args: Args) => void,
) =>
  consumer
    ? (...args: Args) => {
        consumer(...args);
        own(...args);
      }
    : own;

const menuSlotAliases = {
  paper: 'PaperProps',
  list: 'MenuListProps',
  transition: 'TransitionProps',
  backdrop: 'BackdropProps',
};

const mergeMenu: Merge = (defaults, consumer) => {
  const menu = mergeBag(defaults, consumer);
  const ownSlots = asBag(defaults.slotProps);
  const consumerSlots = asBag(consumer.slotProps);
  const slots: Bag = {};
  for (const key of new Set([
    ...Object.keys(ownSlots),
    ...Object.keys(consumerSlots),
    ...Object.keys(menuSlotAliases),
  ])) {
    const alias = menuSlotAliases[key as keyof typeof menuSlotAliases];
    const external = mergeSlot(alias ? asSlot(consumer[alias]) : undefined, asSlot(consumerSlots[key]));
    const merged = mergeSlot(asSlot(ownSlots[key]), external);
    if (merged !== undefined) slots[key] = merged;
  }
  return { ...menu, slotProps: slots };
};

const mergeSelect: Merge = (defaults, consumer) => {
  const select = mergeBag(defaults, consumer);
  const ownBefore = defaults.onBeforeValueChange as Handler | undefined;
  const externalBefore = consumer.onBeforeValueChange as Handler | undefined;
  if (ownBefore && externalBefore) {
    // The own guard can notify a controlled parent. Run the consumer veto before it.
    select.onBeforeValueChange = (...args: unknown[]) =>
      externalBefore(...args) !== false && ownBefore(...args) !== false;
  }
  if (defaults.SelectDisplayProps || consumer.SelectDisplayProps) {
    select.SelectDisplayProps = mergeBag(asBag(defaults.SelectDisplayProps), asBag(consumer.SelectDisplayProps));
  }
  if (defaults.MenuProps || consumer.MenuProps) {
    select.MenuProps = mergeMenu(asBag(defaults.MenuProps), asBag(consumer.MenuProps));
  }
  return select;
};

export const mergeTextFieldSlots = (
  textFieldProps: VanguardTextFieldProps,
  selectDefaults: Bag | undefined,
  ownAdornments: Bag,
  onScroll: () => void,
  rootHandlers: { onChange: unknown; onFocus: unknown; onBlur: unknown },
  select: boolean,
  readOnly?: boolean,
): VanguardTextFieldProps['slotProps'] => {
  const slots = asBag(textFieldProps.slotProps);
  const consumerSelect = mergeSlot(asSlot(textFieldProps.SelectProps), asSlot(slots.select), mergeSelect);
  const htmlInput = mergeSlot(asSlot(textFieldProps.inputProps), asSlot(slots.htmlInput));
  const input = mergeSlot(asSlot(textFieldProps.InputProps), asSlot(slots.input), (legacy, modern) => {
    const merged = { ...mergeBag(legacy, modern), ...ownAdornments };
    // These input-slot handlers replace the root handlers on text inputs. Preserve both at their single call site.
    if (!select) {
      for (const key of ['onChange', 'onFocus', 'onBlur'] as const) {
        const consumer = merged[key];
        if (typeof consumer === 'function') {
          merged[key] = chainTextFieldHandler(rootHandlers[key] as Handler, consumer as Handler);
        }
      }
    }
    return merged;
  });

  return {
    ...slots,
    ...(input ? { input } : {}),
    htmlInput: mergeSlot({ onScroll }, htmlInput, (defaults, consumer) => {
      const merged = mergeBag(defaults, consumer);
      return readOnly === undefined ? merged : { ...merged, readOnly };
    }),
    ...(selectDefaults || consumerSelect ? { select: mergeSlot(selectDefaults, consumerSelect, mergeSelect) } : {}),
  } as VanguardTextFieldProps['slotProps'];
};
