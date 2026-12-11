import { TextField } from '@mui/material';
import { act, fireEvent, render } from '@testing-library/react';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { type AutocompleteRenderInputParams, OwnAutocomplete } from '../../primitives/react/Autocomplete/Autocomplete';
import { Autocomplete as AutocompleteComponent } from './Autocomplete';
import { Autocomplete } from './AutocompleteParts';

/**
 * Autocomplete compound parts (arch stream gap 1, plan §41.7): `Autocomplete.Root` + `Input` + `Listbox` + `Option`
 * render the own primitive (`OwnAutocomplete`) with the props they collect, so the DOM and the callbacks are the
 * primitive's. Each case is written once as primitive props and once as parts and driven through open → ArrowDown ×2
 * → Enter → type → Escape; compared per step: document body and the callback log. Ids are fixed (`id`), nothing is
 * normalized. Core `Autocomplete` (formconfig, adornments) is untouched: the statics only sit on it.
 */
type AnyProps = Record<string, unknown>;
type Opt = { label: string; group: string; disabled?: boolean };
const FRUITS = ['Apple', 'Banana', 'Cherry', 'Date'];
const GROUPED: Opt[] = [
  { label: 'Apple', group: 'A' },
  { label: 'Apricot', group: 'A' },
  { label: 'Banana', group: 'B', disabled: true },
  { label: 'Blueberry', group: 'B' },
];

const renderInput = (params: AutocompleteRenderInputParams) => (
  <TextField {...(params as unknown as AnyProps)} label="Fruit" />
);
const renderOption = (props: AnyProps & { key?: string }, option: unknown, state: AnyProps) => {
  const { key, ...rest } = props;
  return (
    <li key={key} {...rest} data-case-option="">
      {`${typeof option === 'string' ? option : (option as Opt).label}${state.selected ? ' ✓' : ''}`}
    </li>
  );
};

type Case = { name: string; props: AnyProps; listbox?: AnyProps; option?: boolean };
const CASES: Case[] = [
  { name: 'plain options', props: { options: FRUITS } },
  {
    name: 'portal off, value, disabled option',
    props: { options: FRUITS, value: 'Banana', disablePortal: true, getOptionDisabled: (o: unknown) => o === 'Cherry' },
  },
  { name: 'custom option render', props: { options: FRUITS }, option: true },
  {
    name: 'listbox className + style',
    props: { options: FRUITS },
    listbox: { className: 'lb-x', style: { maxHeight: 120 } },
  },
  {
    name: 'grouped objects, disabled, listbox props over Root slotProps.listbox',
    props: {
      options: GROUPED,
      groupBy: (o: Opt) => o.group,
      getOptionLabel: (o: Opt) => o.label,
      getOptionDisabled: (o: Opt) => Boolean(o.disabled),
      slotProps: { listbox: { className: 'root-lb', 'data-x': 'root' } },
    },
    listbox: { 'data-x': 'part' },
  },
  { name: 'multiple, autoHighlight', props: { options: FRUITS, multiple: true, autoHighlight: true } },
  { name: 'freeSolo', props: { options: FRUITS, freeSolo: true } },
];

const withLog = (props: AnyProps, log: string[]) => {
  const cb =
    (name: string) =>
    (...args: unknown[]) =>
      log.push(`${name}:${JSON.stringify(args.slice(1))}`);
  return {
    id: 'ac',
    onChange: cb('change'),
    onInputChange: cb('input'),
    onHighlightChange: cb('highlight'),
    onOpen: cb('open'),
    onClose: cb('close'),
    ...props,
  };
};

const asPrimitive = (c: Case, log: string[]) => {
  const props = withLog(c.props, log) as AnyProps & { slotProps?: AnyProps };
  const slotProps = c.listbox
    ? { ...props.slotProps, listbox: { ...(props.slotProps?.listbox as AnyProps), ...c.listbox } }
    : props.slotProps;
  const Primitive = OwnAutocomplete as React.ElementType;
  return (
    <Primitive
      {...props}
      slotProps={slotProps}
      renderInput={renderInput}
      renderOption={c.option ? renderOption : undefined}
    />
  );
};

const asParts = (c: Case, log: string[]) => (
  <Autocomplete.Root {...(withLog(c.props, log) as unknown as { options: unknown[] })}>
    <Autocomplete.Input render={renderInput} />
    {c.listbox ? <Autocomplete.Listbox {...c.listbox} /> : null}
    {c.option ? <Autocomplete.Option render={renderOption} /> : null}
  </Autocomplete.Root>
);

const run = (build: (log: string[]) => React.ReactElement) => {
  const log: string[] = [];
  const trace: { step: string; body: string; log: string[] }[] = [];
  const view = render(build(log));
  const input = view.container.querySelector('input') as HTMLInputElement;
  const snap = (step: string) => trace.push({ step, body: document.body.innerHTML, log: log.splice(0) });
  snap('mount');
  act(() => {
    fireEvent.mouseDown(input);
  });
  snap('open');
  for (const key of ['ArrowDown', 'ArrowDown', 'Enter']) {
    act(() => {
      fireEvent.keyDown(input, { key });
    });
    snap(key);
  }
  act(() => {
    fireEvent.change(input, { target: { value: 'b' } });
  });
  snap('type b');
  act(() => {
    fireEvent.keyDown(input, { key: 'Escape' });
  });
  snap('Escape');
  view.unmount();
  view.container.remove();
  return trace;
};

describe('Autocomplete parts render the primitive identically', () => {
  it.each(CASES.map((c) => [c.name, c] as const))('%s', (_name, c) => {
    const primitive = run((log) => asPrimitive(c, log));
    const parts = run((log) => asParts(c, log));
    expect(parts).toEqual(primitive);
  });
});

describe('Autocomplete statics', () => {
  it('sit on the unchanged core Autocomplete (same function object), plain assignments', () => {
    expect(Autocomplete).toBe(AutocompleteComponent);
    expect(Object.keys(Autocomplete).sort()).toEqual(['Input', 'Listbox', 'Option', 'Root']);
    expect(typeof Autocomplete.Root).toBe('function');
  });

  it('a part outside Autocomplete.Root, or a Root without Input, throws', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => render(<Autocomplete.Listbox />)).toThrow(/Autocomplete\.Root/);
    expect(() => render(<Autocomplete.Root options={FRUITS}>{null}</Autocomplete.Root>)).toThrow(/Autocomplete\.Input/);
    vi.mocked(console.error).mockRestore();
  });
});
