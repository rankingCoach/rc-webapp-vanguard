import { TextField } from '@mui/material';
import { act, fireEvent, render } from '@testing-library/react';
import React from 'react';
import { describe, expect, it } from 'vitest';
import OwnAutocomplete from './Autocomplete';

/**
 * UI SDK state attributes (arch stream gap 2, review rows 5-6) on the Autocomplete listbox and options: the listbox and
 * each option name their part (`data-slot`); an option carries `data-selected`, `data-disabled` and, while it is the
 * keyboard/pointer highlight, `data-highlighted`. Present-or-absent; additive (the MUI classes stay).
 */
// Rendered as an element type, as _autocomplete-ids.spec does (renderInput gets MUI TextField params).
const C = OwnAutocomplete as React.ElementType;
const open = () => {
  const view = render(
    <C
      disablePortal
      options={['Apple', 'Banana', 'Cherry']}
      value={'Banana'}
      getOptionDisabled={(option: unknown) => option === 'Cherry'}
      renderInput={(params: Record<string, unknown>) => <TextField {...params} />}
    />,
  );
  const input = view.container.querySelector('input') as HTMLInputElement;
  act(() => {
    fireEvent.mouseDown(input);
  });
  const options = () => Array.from(view.container.querySelectorAll<HTMLElement>('[role="option"]'));
  return { view, input, options };
};

describe('Autocomplete listbox and option state attributes', () => {
  it('slots on the listbox and the options', () => {
    const { view, options } = open();
    expect(view.container.querySelector('[role="listbox"]')?.getAttribute('data-slot')).toBe('autocomplete-listbox');
    expect(options().map((o) => o.getAttribute('data-slot'))).toEqual([
      'autocomplete-option',
      'autocomplete-option',
      'autocomplete-option',
    ]);
  });

  it('selected and disabled options are flagged, the others are not', () => {
    const { options } = open();
    expect(options().map((o) => o.hasAttribute('data-selected'))).toEqual([false, true, false]);
    expect(options().map((o) => o.hasAttribute('data-disabled'))).toEqual([false, false, true]);
    expect(options().every((o) => o.getAttribute('data-selected') !== 'false')).toBe(true);
  });

  it('data-highlighted follows the highlighted option and leaves the previous one', () => {
    const { input, options } = open();
    const highlighted = () => options().map((o) => o.hasAttribute('data-highlighted'));
    act(() => {
      fireEvent.keyDown(input, { key: 'ArrowDown' });
    });
    const first = highlighted();
    expect(first.filter(Boolean)).toHaveLength(1);
    act(() => {
      fireEvent.keyDown(input, { key: 'ArrowUp' });
    });
    const second = highlighted();
    expect(second.filter(Boolean)).toHaveLength(1);
    expect(second).not.toEqual(first);
    // Same element as MUI's focus class: the attribute is the data twin of `Mui-focused`.
    for (const option of options()) {
      expect(option.hasAttribute('data-highlighted')).toBe(option.classList.contains('Mui-focused'));
    }
  });
});
