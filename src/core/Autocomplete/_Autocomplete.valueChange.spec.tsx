import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen } from '@test-utils/test-utils';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { Autocomplete } from './Autocomplete';

const fruits = ['Apple', 'Banana'];

it('reports a pointer selection with its native event and raw option', async () => {
  const onValueChange = vi.fn();
  render(<Autocomplete options={fruits} onValueChange={onValueChange} />);
  await userEvent.click(screen.getByRole('combobox'));
  const option = await screen.findByRole('option', { name: 'Banana' });
  const click = new MouseEvent('click', { bubbles: true, cancelable: true });
  fireEvent(option, click);

  expect(onValueChange).toHaveBeenCalledExactlyOnceWith(
    'Banana',
    expect.objectContaining({ reason: 'item-press', source: 'mouse', event: click, option: 'Banana' }),
  );
  expect(screen.getByRole('combobox')).toHaveValue('Banana');
});

it('reports a keyboard selection with its native event', async () => {
  const onValueChange = vi.fn();
  render(<Autocomplete options={fruits} onValueChange={onValueChange} />);
  const input = screen.getByRole('combobox');
  await userEvent.click(input);
  await screen.findByRole('option', { name: 'Apple' });
  await userEvent.keyboard('{ArrowDown}');
  const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Enter', keyCode: 13 });
  fireEvent(input, event);

  expect(onValueChange).toHaveBeenCalledExactlyOnceWith(
    'Apple',
    expect.objectContaining({ reason: 'item-press', source: 'keyboard', event, option: 'Apple' }),
  );
  expect(input).toHaveValue('Apple');
});

it('keeps the typed text, list and form value when a selection is canceled', async () => {
  const onValueChange = vi.fn((_value, details) => details.cancel());
  const onInputChange = vi.fn();
  const setStateValue = vi.fn();
  const formconfig = { _inputRef: { current: null }, stateValue: null, setStateValue };
  render(
    <Autocomplete
      options={fruits}
      onValueChange={onValueChange}
      onInputChange={onInputChange}
      formconfig={formconfig as any}
      highlightOptions={false}
    />,
  );
  const input = screen.getByRole('combobox');
  await userEvent.type(input, 'Ban');
  const option = await screen.findByRole('option', { name: 'Banana' });
  onInputChange.mockClear();
  setStateValue.mockClear();
  await userEvent.click(option);

  expect(onValueChange).toHaveBeenCalledExactlyOnceWith(
    'Banana',
    expect.objectContaining({ canceled: true, option: 'Banana' }),
  );
  expect(input).toHaveValue('Ban');
  expect(option).toBeVisible();
  expect(onInputChange).not.toHaveBeenCalled();
  expect(setStateValue).not.toHaveBeenCalled();
});

it('keeps the typed text, list and form value when a controlled selection is canceled', async () => {
  const onValueChange = vi.fn((_value, details) => details.cancel());
  const onInputChange = vi.fn();
  const setStateValue = vi.fn();
  const formconfig = { _inputRef: { current: null }, stateValue: 'Apple', setStateValue };
  render(
    <Autocomplete
      controlled
      value="Apple"
      options={fruits}
      onValueChange={onValueChange}
      onInputChange={onInputChange}
      formconfig={formconfig}
      highlightOptions={false}
    />,
  );
  const input = screen.getByRole('combobox');
  await userEvent.type(input, 'Ban', { initialSelectionStart: 0, initialSelectionEnd: 5 });
  const option = await screen.findByRole('option', { name: 'Banana' });
  expect(input).toHaveValue('Ban');
  expect(input).toHaveAttribute('aria-expanded', 'true');
  onInputChange.mockClear();
  setStateValue.mockClear();

  await userEvent.click(option);

  expect(onValueChange).toHaveBeenCalledExactlyOnceWith(
    'Banana',
    expect.objectContaining({ canceled: true, option: 'Banana' }),
  );
  expect(input).toHaveValue('Ban');
  expect(input).toHaveAttribute('aria-expanded', 'true');
  expect(option).toBeVisible();
  expect(onInputChange).not.toHaveBeenCalled();
  expect(setStateValue).not.toHaveBeenCalled();
});
