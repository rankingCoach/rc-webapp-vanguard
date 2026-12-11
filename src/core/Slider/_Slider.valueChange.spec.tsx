import { Slider } from '@vanguard/Slider/Slider';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { act, fireEvent, render, screen } from '../../../test-utils/test-utils';

/** 5.0 contract: onValueChange(value, ChangeDetails & { activeThumb }) with ui-sdk reasons; cancel() keeps the value. */
const root = (container: HTMLElement) => {
  const el = container.querySelector('.MuiSlider-root') as HTMLElement;
  el.getBoundingClientRect = () =>
    ({ left: 0, top: 0, width: 100, height: 10, right: 100, bottom: 10, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
  return el;
};
const pointer = (type: string, target: EventTarget, x: number, buttons = 1) => {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: 5, button: 0, buttons });
  Object.defineProperty(event, 'pointerId', { value: 1 });
  Object.defineProperty(event, 'pointerType', { value: 'mouse' });
  act(() => {
    target.dispatchEvent(event);
  });
};

describe('Slider onValueChange (5.0 contract)', () => {
  it('reports reason, native event, source and activeThumb: imperative, track-press, drag, step-key', () => {
    const onValueChange = vi.fn();
    const { container } = render(<Slider value={50} min={0} max={100} onValueChange={onValueChange} />);
    const mount = onValueChange.mock.calls.at(-1);
    expect(mount?.[0]).toBe(50);
    expect(mount?.[1].reason).toBe('imperative');
    expect(mount?.[1].event).toBeUndefined();
    expect(mount?.[1].source).toBe('programmatic');
    onValueChange.mockClear();

    const el = root(container);
    pointer('pointerdown', el, 30);
    pointer('pointermove', document, 40);
    pointer('pointerup', document, 40, 0);
    const reasons = onValueChange.mock.calls.map(([value, d]) => [value, d.reason, d.event?.type, d.activeThumb]);
    expect(reasons).toEqual([
      [30, 'track-press', 'pointerdown', 0],
      [40, 'drag', 'pointermove', 0],
    ]);
    expect(onValueChange.mock.calls[0][1].source).toBe('mouse');
    onValueChange.mockClear();

    fireEvent.keyDown(screen.getByRole('slider'), { key: 'ArrowRight' });
    expect(onValueChange.mock.calls.map(([value, d]) => [value, d.reason, d.source])).toEqual([
      [41, 'step-key', 'keyboard'],
    ]);
  });

  it('details.cancel() keeps the value', () => {
    const { container } = render(
      <Slider value={50} min={0} max={100} onValueChange={(_value, details) => details.cancel()} />,
    );
    const el = root(container);
    pointer('pointerdown', el, 30);
    pointer('pointerup', document, 30, 0);
    expect(screen.getByRole('slider').getAttribute('aria-valuenow')).toBe('50');
  });
});
