import { fireEvent, render, screen } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { Switch as WordPressSwitch } from '../../index-wordpress';
import { type ChangeDetails } from '../../primitives/core/change-details';
import { Switch } from './Switch';

// The WordPress entry also loads animation code, which needs a canvas that jsdom does not implement.
vi.mock('lottie-web', () => ({ default: {} }));
vi.mock('lottie-web/build/player/lottie_light', () => ({ default: {} }));

const input = () => screen.getByRole<HTMLInputElement>('checkbox');

describe('Switch onCheckedChange', () => {
  it('reports the next checked state and the original native click, then updates uncontrolled state', () => {
    const onCheckedChange = vi.fn<(checked: boolean, details: ChangeDetails<'press'>) => void>();
    const { container } = render(<Switch defaultChecked onCheckedChange={onCheckedChange} />);

    expect(input().checked).toBe(true);
    const click = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 });
    fireEvent(input(), click);

    expect(onCheckedChange).toHaveBeenCalledExactlyOnceWith(
      false,
      expect.objectContaining({ reason: 'press', source: 'mouse', event: click, canceled: false }),
    );
    expect(onCheckedChange.mock.calls[0][1].event).toBe(click);
    expect(input().checked).toBe(false);
    expect(container.querySelector('[data-slot="switch"]')?.hasAttribute('data-checked')).toBe(false);
  });

  it('keeps state on cancellation and accepts the next uncontrolled change', () => {
    const onCheckedChange = vi.fn<(checked: boolean, details: ChangeDetails<'press'>) => void>();
    onCheckedChange.mockImplementationOnce((_checked, details) => details.cancel());
    const { container } = render(<Switch onCheckedChange={onCheckedChange} />);
    const root = container.querySelector('[data-slot="switch"]');

    fireEvent.click(input());
    expect(onCheckedChange.mock.calls[0]).toEqual([true, expect.objectContaining({ canceled: true })]);
    expect(input().checked).toBe(false);
    expect(root?.hasAttribute('data-checked')).toBe(false);

    fireEvent.click(input());
    expect(onCheckedChange.mock.calls[1]).toEqual([true, expect.objectContaining({ canceled: false })]);
    expect(input().checked).toBe(true);
    expect(root?.hasAttribute('data-checked')).toBe(true);
  });

  it('keeps null and loading controlled as unchecked and follows a new checked prop', () => {
    const onCheckedChange = vi.fn();
    const { rerender } = render(<Switch checked={null} defaultChecked onCheckedChange={onCheckedChange} />);

    expect(input().checked).toBe(false);
    fireEvent.click(input());
    expect(onCheckedChange).toHaveBeenCalledExactlyOnceWith(true, expect.objectContaining({ reason: 'press' }));
    expect(input().checked).toBe(false);

    rerender(<Switch checked />);
    expect(input().checked).toBe(true);
    rerender(<Switch checked="loading" />);
    expect(input().checked).toBe(false);
  });

  it('keeps a read-only switch checked without reporting a change', () => {
    const onCheckedChange = vi.fn();
    const { rerender } = render(<Switch defaultChecked readOnly onCheckedChange={onCheckedChange} />);

    fireEvent.click(input());
    expect(onCheckedChange).not.toHaveBeenCalled();
    expect(input().checked).toBe(true);

    rerender(<Switch defaultChecked onCheckedChange={onCheckedChange} />);
    fireEvent.click(input());
    expect(onCheckedChange).toHaveBeenCalledExactlyOnceWith(false, expect.objectContaining({ reason: 'press' }));
    expect(input().checked).toBe(false);
  });
});

describe('WordPress Switch', () => {
  it('keeps value controlled and passes the React ChangeEvent to its 4.0 callback', () => {
    const onChange = vi.fn<React.ChangeEventHandler<HTMLInputElement>>((event) => {
      expect(event.type).toBe('change');
      expect(event.currentTarget).toBe(input());
      expect(event.currentTarget.checked).toBe(true);
      expect(event.nativeEvent).toBeInstanceOf(MouseEvent);
    });
    const { rerender } = render(<WordPressSwitch value={null} onChange={onChange} />);

    fireEvent.click(input());
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(input().checked).toBe(false);
    rerender(<WordPressSwitch value />);
    expect(input().checked).toBe(true);
    rerender(<WordPressSwitch value="loading" />);
    expect(input().checked).toBe(false);
  });
});
