import React from 'react';
import { InputTextField } from '../../../primitives/react/TextField/InputTextField';
import { SelectTextField } from '../../../primitives/react/TextField/SelectTextField';
import type { VanguardTextFieldProps } from '../mui-legacy-props';
import { mapLegacyComponentAliases, mapLegacyModalAliases, mapLegacySlots } from '../mui-slot-compat';
import { useThemeDefaultProps } from '../theme-default-props';
import { warnIgnoredMuiProps } from '../warn-ignored-mui-props';
import { TextFieldReferenceContext } from './text-field-reference-seam';

/**
 * InputBase-root props only MUI models. MUI removal (owner decision 2026-11-29): no consumer passes them, so they are
 * dropped with a dev warning and the field stays on the own core.
 */
const OWN_TEXT_FALLBACK_INPUT_KEYS = [
  'inputProps',
  'slots',
  'slotProps',
  'components',
  'componentsProps',
  'classes',
  'renderSuffix',
  'sx',
  'disableInjectingGlobalStyles',
];
const OWN_TEXT_FALLBACK_SLOT_PROPS = ['root', 'select'];

const omit = <T extends Record<string, unknown>>(object: T | undefined, keys: readonly string[]) => {
  if (!object) return object;
  const out: Record<string, unknown> = { ...object };
  for (const key of keys) delete out[key];
  return out as T;
};

/** Resolve theme defaults before removing the legacy public TextField aliases. */
export const MuiTextField = (inProps: VanguardTextFieldProps) => {
  // MUI's useThemeProps semantics without importing MUI (src/core/_internal/theme-default-props.ts, option 5.3).
  const props = useThemeDefaultProps(inProps as Record<string, unknown>, 'MuiTextField') as VanguardTextFieldProps;
  // Theme defaults for the label (consumer MUI ThemeProvider), honoured on the own-core select path too.
  const labelThemeDefaults = useThemeDefaultProps({}, 'MuiInputLabel') as { component?: React.ElementType };
  const generatedId = React.useId();
  const Reference = React.useContext(TextFieldReferenceContext);
  const id = props.id ?? generatedId;
  const mapped = mapLegacySlots(
    { ...props, id },
    {
      InputProps: 'input',
      inputProps: 'htmlInput',
      InputLabelProps: 'inputLabel',
      SelectProps: 'select',
      FormHelperTextProps: 'formHelperText',
    },
  );
  const select = mapped.slotProps?.select;
  const mapSelect = (resolved: Exclude<typeof select, (...args: never[]) => unknown>) => {
    const labelId =
      resolved?.labelId ??
      (mapped.label !== null && mapped.label !== undefined && mapped.label !== '' ? `${id}-label` : undefined);
    const displayId = resolved?.SelectDisplayProps?.id ?? resolved?.id ?? id;
    return {
      ...resolved,
      SelectDisplayProps: {
        'aria-labelledby': [labelId, displayId].filter(Boolean).join(' '),
        ...resolved?.SelectDisplayProps,
      },
      ...(resolved?.MenuProps
        ? {
            MenuProps: mapLegacySlots(
              mapLegacyModalAliases(resolved.MenuProps),
              { PaperProps: 'paper', MenuListProps: 'list', TransitionProps: 'transition', BackdropProps: 'backdrop' },
              { TransitionComponent: 'transition', BackdropComponent: 'backdrop' },
            ),
          }
        : {}),
    };
  };
  const input = mapped.slotProps?.input;
  const mapInput = (resolved: Exclude<typeof input, (...args: never[]) => unknown>) =>
    resolved ? mapLegacyComponentAliases(resolved) : resolved;
  const inputLabel = mapped.slotProps?.inputLabel;
  const useDefaultLabel = !mapped.slots?.inputLabel;
  const mapLabel = (resolved: Exclude<typeof inputLabel, (...args: never[]) => unknown>) => {
    const withDefaults = { ...(mapped.select ? { htmlFor: id } : {}), ...resolved };
    if (!useDefaultLabel) return withDefaults;
    const { component, ...labelProps } = withDefaults;
    return { ...labelProps, vanguardComponent: component };
  };
  if (Reference) {
    // Test seam only (parity references). The removed MUI route's condition, unchanged: a select with a native or
    // non-outlined field, or a text field with any MUI-only key.
    const outlined = (mapped.variant ?? 'outlined') === 'outlined';
    const inputSlot = typeof input === 'function' ? undefined : (mapInput(input as never) as Record<string, unknown>);
    const removedRouteTook = mapped.select
      ? !outlined || Boolean(typeof select === 'function' ? false : select?.native)
      : !outlined ||
        typeof input === 'function' ||
        typeof mapped.slotProps?.htmlInput === 'function' ||
        typeof inputLabel === 'function' ||
        OWN_TEXT_FALLBACK_INPUT_KEYS.some((key) => inputSlot?.[key] !== undefined) ||
        !Object.keys(mapped.slots ?? {}).every((key) => key === 'inputLabel') ||
        OWN_TEXT_FALLBACK_SLOT_PROPS.some((key) => (mapped.slotProps as Record<string, unknown> | undefined)?.[key]) ||
        (mapped as { classes?: unknown }).classes !== undefined;
    if (Reference.mode === 'all' || removedRouteTook) return renderReference(Reference.component);
  }
  function renderReference(Component: React.ComponentType<Record<string, unknown>>) {
    // The parity reference pane renders MUI's TextField with exactly what the removed MUI route got.
    return (
      <Component
        {...(mapped as Record<string, unknown>)}
        slotProps={{
          ...(mapped.slotProps as Record<string, unknown>),
          input: typeof input === 'function' ? (state: never) => mapInput(input(state)) : mapInput(input),
          inputLabel:
            typeof inputLabel === 'function' ? (state: never) => mapLabel(inputLabel(state)) : mapLabel(inputLabel),
          select: typeof select === 'function' ? (state: never) => mapSelect(select(state)) : mapSelect(select),
        }}
      />
    );
  }
  const resolve = <T,>(slot: T, state = {}) => (typeof slot === 'function' ? (slot as (s: object) => T)(state) : slot);
  const nonOutlined = (mapped.variant ?? 'outlined') !== 'outlined';
  const ownProps = nonOutlined
    ? omit(mapped as Record<string, unknown>, ['variant'])
    : (mapped as Record<string, unknown>);
  if (mapped.select) {
    // Select mode runs on Vanguard's own core (no MUI): same post-mapping props, MUI-identical DOM/behaviour.
    const ownerState = {
      ...mapped,
      autoFocus: mapped.autoFocus ?? false,
      color: mapped.color ?? 'primary',
      disabled: mapped.disabled ?? false,
      error: mapped.error ?? false,
      fullWidth: mapped.fullWidth ?? false,
      multiline: mapped.multiline ?? false,
      required: mapped.required ?? false,
      variant: mapped.variant ?? 'outlined',
    };
    const resolvedSelect = resolve(select, ownerState) as Record<string, unknown> | undefined;
    warnIgnoredMuiProps('TextField', [
      ...(nonOutlined ? ['variant'] : []),
      ...(resolvedSelect?.native ? ['SelectProps.native'] : []),
    ]);
    return (
      <SelectTextField
        {...ownProps}
        id={id}
        select
        slots={mapped.slots as Record<string, unknown>}
        slotProps={{
          ...(mapped.slotProps as Record<string, unknown>),
          input: mapInput(resolve(input, ownerState) as never) as Record<string, unknown>,
          htmlInput: resolve(mapped.slotProps?.htmlInput, ownerState) as Record<string, unknown>,
          inputLabel: {
            ...(labelThemeDefaults.component ? { component: labelThemeDefaults.component } : {}),
            ...(mapLabel(resolve(inputLabel, ownerState) as never) as Record<string, unknown>),
          },
          select: mapSelect(omit(resolvedSelect, ['native']) as never) as Record<string, unknown>,
        }}
      />
    );
  }
  // Text mode (input / auto-growing textarea) on Vanguard's own core, MUI-identical DOM and behaviour. MUI-only props
  // (non-outlined variants, MUI classes/slots, function slot props) are dropped with a dev warning.
  const resolvedInputRaw = mapInput(resolve(input) as never) as Record<string, unknown> | undefined;
  const ignoredInputKeys = OWN_TEXT_FALLBACK_INPUT_KEYS.filter((key) => resolvedInputRaw?.[key] !== undefined);
  const resolvedInput = omit(resolvedInputRaw, ignoredInputKeys);
  const ignoredSlots = Object.keys(mapped.slots ?? {}).filter((key) => key !== 'inputLabel');
  const slotProps = (mapped.slotProps ?? {}) as Record<string, unknown>;
  const ignoredSlotProps = OWN_TEXT_FALLBACK_SLOT_PROPS.filter((key) => slotProps[key] !== undefined);
  const functionSlots = (['input', 'htmlInput', 'inputLabel'] as const).filter(
    (key) => typeof slotProps[key] === 'function',
  );
  const hasClasses = (mapped as { classes?: unknown }).classes !== undefined;
  warnIgnoredMuiProps('TextField', [
    ...(nonOutlined ? ['variant'] : []),
    ...(hasClasses ? ['classes'] : []),
    ...ignoredSlots.map((key) => `slots.${key}`),
    ...ignoredSlotProps.map((key) => `slotProps.${key}`),
    ...functionSlots.map((key) => `slotProps.${key} (function form)`),
    ...ignoredInputKeys.map((key) => `InputProps.${key}`),
  ]);
  const textProps = omit(ownProps, hasClasses ? ['classes'] : []) as Record<string, unknown>;
  return (
    <InputTextField
      {...textProps}
      id={id}
      slots={omit(mapped.slots as Record<string, unknown>, ignoredSlots)}
      slotProps={{
        ...omit(slotProps, ignoredSlotProps),
        input: resolvedInput,
        ...(typeof slotProps.htmlInput === 'function' ? { htmlInput: resolve(slotProps.htmlInput) } : {}),
        inputLabel: {
          ...(labelThemeDefaults.component ? { component: labelThemeDefaults.component } : {}),
          ...(mapLabel(resolve(inputLabel) as never) as Record<string, unknown>),
        },
      }}
    />
  );
};
