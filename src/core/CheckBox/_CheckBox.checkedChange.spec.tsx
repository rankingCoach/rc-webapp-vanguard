import { useFormStore } from '@custom-hooks/use-form-store';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { type ChangeDetails, type CheckedChangeHandler } from '../../primitives/core/change-details';
import { Form } from '../Form/Form';
import { CheckBox } from './CheckBox';

const input = () => screen.getByRole<HTMLInputElement>('checkbox');

const Field = ({ onCheckedChange }: { onCheckedChange: CheckedChangeHandler<ChangeDetails<'press'>> }) => {
  const form = useFormStore({ initialValues: { agree: false }, inputs: { agree: { fieldType: 'Checkbox' } } });
  return (
    <Form config={form.formConfig}>
      <CheckBox field="agree" label="Agree" onCheckedChange={onCheckedChange} />
      <output>{String(form.values.agree)}</output>
    </Form>
  );
};

describe('CheckBox onCheckedChange', () => {
  it('initializes uncontrolled state and reports the native input click once', () => {
    const onCheckedChange = vi.fn<CheckedChangeHandler<ChangeDetails<'press'>>>();
    render(<CheckBox defaultChecked label="Agree" onCheckedChange={onCheckedChange} />);

    expect(input().checked).toBe(true);
    const click = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 });
    fireEvent(input(), click);

    expect(onCheckedChange).toHaveBeenCalledExactlyOnceWith(
      false,
      expect.objectContaining({ event: click, reason: 'press', source: 'mouse', canceled: false }),
    );
    expect(onCheckedChange.mock.calls[0][1].event).toBe(click);
    expect(input().checked).toBe(false);
  });

  it('reports the requested state while checked stays controlled by the caller', () => {
    const onCheckedChange = vi.fn();
    const { rerender } = render(<CheckBox checked={false} defaultChecked label="Agree" onCheckedChange={onCheckedChange} />);

    fireEvent.click(screen.getByText('Agree'), { detail: 1 });
    expect(onCheckedChange).toHaveBeenCalledExactlyOnceWith(true, expect.objectContaining({ reason: 'press' }));
    expect(input().checked).toBe(false);

    rerender(<CheckBox checked label="Agree" onCheckedChange={onCheckedChange} />);
    expect(input().checked).toBe(true);
  });

  it('skips the bound state update on cancellation and accepts the next change', () => {
    const onCheckedChange = vi.fn<CheckedChangeHandler<ChangeDetails<'press'>>>();
    onCheckedChange.mockImplementationOnce((_checked, details) => details.cancel());
    render(<Field onCheckedChange={onCheckedChange} />);

    fireEvent.click(input());
    expect(onCheckedChange).toHaveBeenCalledExactlyOnceWith(true, expect.objectContaining({ canceled: true }));
    expect(input().checked).toBe(false);
    expect(screen.getByRole('status').textContent).toBe('false');

    fireEvent.click(input());
    expect(onCheckedChange).toHaveBeenCalledTimes(2);
    expect(onCheckedChange).toHaveBeenLastCalledWith(true, expect.objectContaining({ canceled: false }));
    expect(input().checked).toBe(true);
    expect(screen.getByRole('status').textContent).toBe('true');
  });
});

describe.each([
  ['classic', null],
  ['designLanguage', ''],
  ['default', 'default'],
] as const)('CheckBox native mixed state in %s', (_look, attribute) => {
  const setLook = () => {
    if (attribute === null) document.body.removeAttribute('data-design-language');
    else document.body.setAttribute('data-design-language', attribute);
  };

  it('follows controlled checked and intermediate props and retains the state when a request is declined', () => {
    setLook();
    const onCheckedChange = vi.fn();
    const { rerender } = render(<CheckBox checked intermediate onCheckedChange={onCheckedChange} />);

    expect(input()).toBePartiallyChecked();
    expect(input()).not.toHaveAttribute('aria-checked');
    fireEvent.click(input());
    expect(onCheckedChange).toHaveBeenCalledExactlyOnceWith(false, expect.objectContaining({ reason: 'press' }));
    expect(input()).toBePartiallyChecked();

    rerender(<CheckBox checked={false} intermediate onCheckedChange={onCheckedChange} />);
    expect(input()).not.toBePartiallyChecked();
    expect(input()).not.toBeChecked();
    rerender(<CheckBox checked intermediate onCheckedChange={onCheckedChange} />);
    expect(input()).toBePartiallyChecked();
    rerender(<CheckBox checked onCheckedChange={onCheckedChange} />);
    expect(input()).not.toBePartiallyChecked();
    expect(input()).toBeChecked();
  });

  it('follows uncontrolled checked state and retains a mixed state across a canceled press', () => {
    setLook();
    const onCheckedChange = vi.fn<CheckedChangeHandler<ChangeDetails<'press'>>>();
    onCheckedChange.mockImplementationOnce((_checked, details) => details.cancel());
    render(<CheckBox defaultChecked intermediate onCheckedChange={onCheckedChange} />);

    expect(input()).toBePartiallyChecked();
    fireEvent.click(input());
    expect(input()).toBePartiallyChecked();

    fireEvent.click(input());
    expect(input()).not.toBePartiallyChecked();
    expect(input()).not.toBeChecked();
    fireEvent.click(input());
    expect(input()).toBePartiallyChecked();
  });
});
