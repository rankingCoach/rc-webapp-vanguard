import type { FormConfigElement } from '@custom-hooks/useFormConfig';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React, { useRef } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { Input as WordPressInput } from '../../index-wordpress';
import type { NonCancelableChangeDetails, ValueChangeHandler } from '../../primitives/core/change-details';
import { Input } from './Input';

vi.mock('lottie-web', () => ({ default: {} }));
vi.mock('lottie-web/build/player/lottie_light', () => ({ default: {} }));

type Handler = ValueChangeHandler<string, NonCancelableChangeDetails<'input-change' | 'imperative'>>;
const input = () => screen.getByLabelText<HTMLInputElement>(/^Name/);

const BoundInput = ({ onValueChange }: { onValueChange: Handler }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const formconfig: FormConfigElement = { _inputRef: inputRef, stateValue: 'from-form' };
  return <Input label="Name" formconfig={formconfig} triggerChangeOnStateFieldChange onValueChange={onValueChange} />;
};

describe('Input onValueChange', () => {
  it('reports the edited string with the original native input event and keyboard source', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<Handler>();
    render(<Input label="Name" defaultValue="A" onValueChange={onValueChange} />);
    const nativeInput = vi.fn();
    input().addEventListener('input', nativeInput);

    await user.type(input(), 'b');

    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(
      'Ab',
      expect.objectContaining({ reason: 'input-change', source: 'keyboard', event: nativeInput.mock.calls[0][0] }),
    );
    const details = onValueChange.mock.calls[0][1];
    expect(details.event).toBe(nativeInput.mock.calls[0][0]);
    expect(details).not.toHaveProperty('cancel');
    expect(details).not.toHaveProperty('canceled');
    expect(input().value).toBe('Ab');
  });

  it('attributes a pointer-led edit to the pointer and clears the source for an unrelated edit', () => {
    const onValueChange = vi.fn<Handler>();
    render(<Input label="Name" onValueChange={onValueChange} />);

    fireEvent(input(), new MouseEvent('pointerdown', { bubbles: true }));
    fireEvent.input(input(), { target: { value: 'pointer' } });
    fireEvent.input(input(), { target: { value: 'virtual' } });

    expect(onValueChange.mock.calls.map(([value, details]) => [value, details.source])).toEqual([
      ['pointer', 'mouse'],
      ['virtual', 'virtual'],
    ]);
  });

  it('treats null as an empty controlled value', () => {
    const onValueChange = vi.fn<Handler>();
    render(<Input label="Name" value={null} onValueChange={onValueChange} />);

    fireEvent.input(input(), { target: { value: 'x' } });

    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('x', expect.objectContaining({ reason: 'input-change' }));
    expect(input().value).toBe('');
  });

  it('reports an opted-in form write as programmatic and without a DOM event', () => {
    const onValueChange = vi.fn<Handler>();
    render(<BoundInput onValueChange={onValueChange} />);

    expect(input().value).toBe('from-form');
    expect(onValueChange.mock.calls).toEqual([
      ['from-form', { reason: 'imperative', source: 'programmatic', event: undefined }],
    ]);
  });

  it('keeps an explicit null empty and suppresses an opted-in form echo', () => {
    const formconfig: FormConfigElement = { _inputRef: { current: null }, stateValue: 'Apple' };
    const onValueChange = vi.fn<Handler>();
    const { container } = render(
      <Input
        label="Name"
        value={null}
        formconfig={formconfig}
        counter
        maxLength={40}
        triggerChangeOnStateFieldChange
        onValueChange={onValueChange}
      />,
    );

    expect.soft(input().value).toBe('');
    expect.soft(container.querySelector('.vanguard-input-counter')?.textContent).toBe('0/40');
    expect(onValueChange).not.toHaveBeenCalled();
  });
});

describe('WordPress Input', () => {
  it('preserves the uncontrolled field and reports a React ChangeEvent', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn((event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      expect(event.type).toBe('change');
      expect(event.currentTarget).toBe(input());
      expect(event.currentTarget.value).toBe('Ab');
      expect(event.nativeEvent).toBeInstanceOf(Event);
    });
    render(<WordPressInput label="Name" defaultValue="A" onChange={onChange} />);

    await user.type(input(), 'b');

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(input().value).toBe('Ab');
  });
});
