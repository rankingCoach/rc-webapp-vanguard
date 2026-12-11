import React from 'react';
import { OwnAutocomplete, type OwnAutocompleteProps } from '../../primitives/react/Autocomplete/Autocomplete';
import { Autocomplete as AutocompleteComponent } from './Autocomplete';

/**
 * Autocomplete compound parts (arch stream gap 1, plan §41.7; UI SDK anatomy): `Autocomplete.Root`, `.Input`,
 * `.Listbox`, `.Option`, over the own primitive (`OwnAutocomplete`, slots `autocomplete-listbox` /
 * `autocomplete-option`). Declarative: Root reads its Input / Listbox / Option children and renders the primitive with
 * the props they carry (renderInput, slotProps.listbox, renderOption), so the DOM is the primitive's (pinned by
 * _Autocomplete.parts.differential.spec).
 *
 * Core `Autocomplete` (formconfig, adornments, validation) is not changed: this module only hangs the parts on it as
 * statics. It lives in its own module so that the root entry and the `@rankingcoach/vanguard/Autocomplete` subpath
 * both import the one chunk that holds the statics (preserveModules), and Autocomplete.tsx stays byte-identical.
 */
type AnyProps = Record<string, unknown>;
type SlotProps = AnyProps | ((ownerState: AnyProps) => AnyProps);

/** The declared keys of a props type (`Omit` on a type with a string index signature keeps only the signature). */
type KnownKeys<T> = keyof { [K in keyof T as string extends K ? never : number extends K ? never : K]: T[K] };

/** The primitive's props without its render callbacks (the parts provide them); undeclared MUI props pass through. */
export type AutocompleteRootProps = Pick<
  OwnAutocompleteProps,
  Exclude<KnownKeys<OwnAutocompleteProps>, 'onBeforeValueChange' | 'renderInput' | 'renderOption'>
> & {
  /** One `Autocomplete.Input`; optionally `Autocomplete.Listbox` and `Autocomplete.Option` (fragments are fine). */
  children: React.ReactNode;
  [prop: string]: unknown;
};

export interface AutocompleteInputProps {
  /** Renders the text field from the primitive's params (id, disabled, slotProps.input / htmlInput / inputLabel). */
  render: OwnAutocompleteProps['renderInput'];
}

/** Props for the listbox element (`autocomplete-listbox`); they win over Root's `slotProps.listbox`. */
export type AutocompleteListboxProps = AnyProps & { className?: string; style?: React.CSSProperties };

export interface AutocompleteOptionProps {
  /** Renders one option from (props, option, state, ownerState); spread `props` (key separately) onto your element. */
  render: NonNullable<OwnAutocompleteProps['renderOption']>;
}

const misplaced = (part: string) => (): never => {
  throw new Error(`Vanguard: <Autocomplete.${part}> must be a direct child of <Autocomplete.Root>.`);
};

/** Marker parts: Root reads them; rendered anywhere else they throw. */
export const AutocompleteInput = misplaced('Input') as (props: AutocompleteInputProps) => React.ReactElement;
export const AutocompleteListbox = misplaced('Listbox') as (props: AutocompleteListboxProps) => React.ReactElement;
export const AutocompleteOption = misplaced('Option') as (props: AutocompleteOptionProps) => React.ReactElement;

const flatten = (children: React.ReactNode): React.ReactNode[] =>
  React.Children.toArray(children).flatMap((child) =>
    React.isValidElement(child) && child.type === React.Fragment
      ? flatten((child.props as { children?: React.ReactNode }).children)
      : [child],
  );

const findPart = <P,>(nodes: React.ReactNode[], part: (props: P) => React.ReactElement) =>
  nodes.find((node): node is React.ReactElement<P> => React.isValidElement(node) && node.type === part);

/** Listbox part props over Root's slotProps.listbox (object or ownerState function, like the primitive accepts). */
const mergeListbox = (root: SlotProps | undefined, part: AnyProps): SlotProps =>
  typeof root === 'function' ? (ownerState: AnyProps) => ({ ...root(ownerState), ...part }) : { ...root, ...part };

export const AutocompleteRoot = ({ children, slotProps, ...rootProps }: AutocompleteRootProps) => {
  const nodes = flatten(children);
  const input = findPart(nodes, AutocompleteInput);
  if (!input) throw new Error('Vanguard: <Autocomplete.Root> needs one <Autocomplete.Input>.');
  const listbox = findPart(nodes, AutocompleteListbox);
  const option = findPart(nodes, AutocompleteOption);
  const slots = listbox ? { ...slotProps, listbox: mergeListbox(slotProps?.listbox, listbox.props) } : slotProps;
  const props = rootProps as Omit<OwnAutocompleteProps, 'renderInput'> & Pick<OwnAutocompleteProps, 'options'>;
  return (
    <OwnAutocomplete
      {...props}
      slotProps={slots}
      renderInput={input.props.render}
      renderOption={option?.props.render}
    />
  );
};

export interface AutocompleteParts {
  Root: typeof AutocompleteRoot;
  Input: typeof AutocompleteInput;
  Listbox: typeof AutocompleteListbox;
  Option: typeof AutocompleteOption;
}

/**
 * `Autocomplete`: the unchanged core component plus its parts as plain static members (no Proxy). The explicit type
 * keeps the emitted declaration nameable (TS4023 dropped B's Modal.d.ts without it).
 */
export const Autocomplete: typeof AutocompleteComponent & AutocompleteParts = Object.assign(AutocompleteComponent, {
  Root: AutocompleteRoot,
  Input: AutocompleteInput,
  Listbox: AutocompleteListbox,
  Option: AutocompleteOption,
});
