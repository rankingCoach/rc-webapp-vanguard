import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen, within } from '@test-utils/test-utils';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';

import { Select as WordPressSelect } from '../../wordpress/Select';
import { Select, type SelectOptionProp, type SelectProps } from './Select';

const options: SelectOptionProp[] = [
  { key: 0, value: 'apple', title: 'Apple' },
  { key: 1, value: 'banana', title: 'Banana' },
];

const open = async () => {
  await userEvent.click(screen.getByRole('combobox'));
  return screen.findByRole('listbox');
};

it('reports a pointer selection with the option value, metadata and original DOM event', async () => {
  const onValueChange = vi.fn();
  render(<Select options={options} onValueChange={onValueChange} />);
  const listbox = await open();
  const banana = within(listbox).getByRole('option', { name: 'Banana' });
  const click = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 });
  fireEvent(banana, click);

  expect(onValueChange).toHaveBeenCalledExactlyOnceWith(
    'banana',
    expect.objectContaining({ reason: 'item-press', source: 'mouse', event: click, option: options[1] }),
  );
  expect(screen.getByRole('combobox')).toHaveTextContent('Banana');
});

it.each(['SelectProps', 'slotProps.select'])('keeps selection working while %s associates an error with the combobox', async (path) => {
  const onValueChange = vi.fn();
  const onOpen = vi.fn();
  const onClose = vi.fn();
  const onMouseDown = vi.fn();
  const consumerSelect = {
    onOpen,
    onClose,
    SelectDisplayProps: { onMouseDown, 'aria-invalid': true, 'aria-describedby': 'saved-budget-error' },
  };
  const textFieldProps = path === 'SelectProps'
    ? { error: true, SelectProps: consumerSelect }
    : { error: true, slotProps: { select: () => consumerSelect } };
  const user = userEvent.setup();
  const SavedBudget = () => {
    const [value, setValue] = useState<string | number>('');
    return (
      <>
        <Select
          label="Saved budget"
          required
          options={options}
          value={value}
          valueAsDefaultValue={false}
          onValueChange={(next, details) => {
            onValueChange(next, details);
            setValue(next);
          }}
          textFieldProps={value === '' ? textFieldProps : undefined}
        />
        {value === '' && <div id="saved-budget-error">Choose a saved budget</div>}
      </>
    );
  };
  render(<SavedBudget />);
  const combo = screen.getByRole('combobox', { name: /Saved budget/ });
  expect(combo).toHaveAttribute('aria-invalid', 'true');
  expect(combo).toHaveAccessibleDescription('Choose a saved budget');
  fireEvent.mouseDown(combo);
  const option = within(await screen.findByRole('listbox')).getByRole('option', { name: 'Banana' });
  await user.click(option);
  expect(onValueChange).toHaveBeenCalledExactlyOnceWith(
    'banana',
    expect.objectContaining({ reason: 'item-press', source: 'mouse', event: expect.any(MouseEvent), option: options[1] }),
  );
  expect(onOpen).toHaveBeenCalledTimes(1);
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(onMouseDown).toHaveBeenCalledTimes(1);
  expect(combo).toHaveTextContent('Banana');
  expect(combo).not.toHaveAttribute('aria-invalid');
  expect(screen.queryByText('Choose a saved budget')).not.toBeInTheDocument();
});

it('reports Enter on an open option with the original keyboard event', async () => {
  const onValueChange = vi.fn();
  render(<Select options={options} onValueChange={onValueChange} />);
  const listbox = await open();
  const banana = within(listbox).getByRole('option', { name: 'Banana' });
  banana.focus();
  const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Enter' });
  fireEvent(banana, event);

  expect(onValueChange).toHaveBeenCalledExactlyOnceWith(
    'banana',
    expect.objectContaining({ reason: 'item-press', source: 'keyboard', event, option: options[1] }),
  );
});

it('leaves the selected display, menu and form value in place when canceled', async () => {
  const onValueChange = vi.fn((_value, details) => details.cancel?.());
  const setStateValue = vi.fn();
  const formconfig = { _inputRef: { current: null }, stateValue: null, setStateValue };
  render(<Select options={options} value="apple" formconfig={formconfig as any} onValueChange={onValueChange} />);
  const combo = screen.getByRole('combobox');
  const listbox = await open();
  await userEvent.click(within(listbox).getByRole('option', { name: 'Banana' }));

  expect(onValueChange).toHaveBeenCalledExactlyOnceWith(
    'banana',
    expect.objectContaining({ canceled: true, option: options[1] }),
  );
  expect(combo).toHaveTextContent('Apple');
  expect(screen.getByRole('listbox')).toBeVisible();
  expect(within(listbox).getByRole('option', { name: 'Apple' })).toHaveAttribute('aria-selected', 'true');
  expect(setStateValue).not.toHaveBeenCalled();
});

it('reports a form value set by the host with noncancelable programmatic details', () => {
  const onValueChange = vi.fn();
  const formconfig = { _inputRef: { current: null }, stateValue: 'banana' };
  render(<Select options={options} formconfig={formconfig as any} onValueChange={onValueChange} valueAsDefaultValue={false} />);

  expect(onValueChange).toHaveBeenCalledExactlyOnceWith(
    'banana',
    { reason: 'imperative', source: 'programmatic', event: undefined, option: options[1] },
  );
});

it('reports a host form update to numeric option zero and displays that option', () => {
  const zero = { key: 'zero', value: 0, title: 'Zero' };
  const zeroOptions = [...options, zero];
  const onValueChange = vi.fn();
  const formconfig = { _inputRef: { current: null }, stateValue: 'banana' as string | number };
  const { rerender } = render(
    <Select options={zeroOptions} formconfig={formconfig} onValueChange={onValueChange} valueAsDefaultValue={false} />,
  );
  onValueChange.mockClear();

  formconfig.stateValue = 0;
  rerender(<Select options={zeroOptions} formconfig={formconfig} onValueChange={onValueChange} valueAsDefaultValue={false} />);

  expect.soft(screen.getByRole('combobox')).toHaveTextContent('Zero');
  expect(onValueChange).toHaveBeenCalledExactlyOnceWith(0, {
    reason: 'imperative',
    source: 'programmatic',
    event: undefined,
    option: zero,
  });
});

it('preserves the WordPress Select form echo for truthy values and skips numeric zero', () => {
  const zero = { key: 'zero', value: 0, title: 'Zero' };
  const zeroOptions = [...options, zero];
  const onChange = vi.fn();
  const formconfig = { _inputRef: { current: null }, stateValue: 'banana' as string | number };
  const { rerender } = render(
    <WordPressSelect options={zeroOptions} formconfig={formconfig} onChange={onChange} valueAsDefaultValue={false} />,
  );
  expect(onChange).toHaveBeenCalledExactlyOnceWith({ target: { value: 'banana' } }, options[1]);
  onChange.mockClear();

  formconfig.stateValue = 0;
  rerender(<WordPressSelect options={zeroOptions} formconfig={formconfig} onChange={onChange} valueAsDefaultValue={false} />);

  expect(onChange).not.toHaveBeenCalled();
});

it.each([
  { name: '5.0', Picker: Select },
  { name: '4.0 WordPress', Picker: WordPressSelect },
])('keeps undefined and null empty in $name', ({ Picker }) => {
  const { rerender } = render(<Picker options={options} value={undefined} />);
  expect(screen.getByRole('combobox').textContent).toBe('\u200B');

  // Null was accepted at runtime but is outside the public value type under strict null checks.
  const legacyNull = null as unknown as SelectProps['value'];
  rerender(<Picker options={options} value={legacyNull} />);
  expect(screen.getByRole('combobox').textContent).toBe('\u200B');
  rerender(<Picker options={options} value={legacyNull} valueAsDefaultValue={false} />);
  expect(screen.getByRole('combobox').textContent).toBe('\u200B');
});
