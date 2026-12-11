import { Slider, type SliderChangeDetails, type SliderProps } from '@vanguard/Slider/Slider';
import React from 'react';
import { describe, expect, expectTypeOf, it, vi } from 'vitest';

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

  it('reports the range and its interaction thumb, with no thumb for imperative changes', () => {
    type Value = Parameters<NonNullable<SliderProps['onValueChange']>>[0];
    expectTypeOf<Value>().toEqualTypeOf<number | number[] | undefined>();
    const onValueChange = vi.fn<(value: Value, details: SliderChangeDetails) => void>();
    render(<Slider value={[20, 80]} min={0} max={100} onValueChange={onValueChange} />);
    expect(onValueChange.mock.calls.map(([value, details]) => [value, details.reason, details.activeThumb])).toEqual([
      [undefined, 'imperative', undefined],
      [[20, 80], 'imperative', undefined],
    ]);
    onValueChange.mockClear();

    fireEvent.keyDown(screen.getAllByRole('slider')[1], { key: 'ArrowRight' });
    expect(onValueChange.mock.calls.map(([value, details]) => [value, details.reason, details.activeThumb])).toEqual([
      [[20, 81], 'step-key', 1],
    ]);
  });

  it('keyboard crossing reports the sorted thumb index and commits the range (R1-12 F9)', () => {
    type OnCommit = NonNullable<SliderProps['onChangeCommitted']>;
    expectTypeOf<Parameters<OnCommit>[1]>().toEqualTypeOf<number | number[]>();
    const onValueChange = vi.fn<NonNullable<SliderProps['onValueChange']>>();
    const onChangeCommitted = vi.fn<OnCommit>();
    render(
      <Slider value={[40, 45]} min={0} max={100} onValueChange={onValueChange} onChangeCommitted={onChangeCommitted} />,
    );
    const [lowerThumb, upperThumb] = screen.getAllByRole('slider');
    act(() => lowerThumb.focus());
    fireEvent.keyDown(lowerThumb, { key: 'ArrowRight', shiftKey: true });

    expect(onValueChange.mock.calls.at(-1)).toEqual([
      [45, 50], expect.objectContaining({ reason: 'step-key', activeThumb: 1 }),
    ]);
    expect(onChangeCommitted).toHaveBeenCalledExactlyOnceWith(expect.anything(), [45, 50]);
    expect(upperThumb).toHaveAttribute('aria-valuenow', '50');
    expect(upperThumb).toHaveFocus();
    expect(lowerThumb.closest('[data-slot="slider-thumb"]')).not.toHaveClass('Mui-focusVisible');
    expect(upperThumb.closest('[data-slot="slider-thumb"]')).toHaveClass('Mui-focusVisible');
  });

  it('native touch fallback reports touch details and suppresses a rejected commit', () => {
    type TouchDetails = Extract<SliderChangeDetails, { reason: 'track-press' }>;
    expectTypeOf<TouchDetails['event']>().toEqualTypeOf<PointerEvent | TouchEvent | undefined>();
    const onValueChange = vi.fn<NonNullable<SliderProps['onValueChange']>>((_value, details) => details.cancel());
    const onChangeCommitted = vi.fn();
    const { container } = render(
      <Slider value={50} min={0} max={100} onValueChange={onValueChange} onChangeCommitted={onChangeCommitted} />,
    );
    root(container);
    onValueChange.mockClear();

    const touch = (x: number) => ({ changedTouches: [{ identifier: 1, clientX: x, clientY: 5 }] });
    fireEvent.touchStart(screen.getByRole('slider'), touch(30));
    fireEvent.touchMove(document, touch(40));
    fireEvent.touchEnd(document, touch(40));
    expect(onValueChange.mock.calls.map(([value, details]) => [value, details.reason, details.source])).toEqual([
      [30, 'track-press', 'touch'],
      [40, 'drag', 'touch'],
    ]);
    expect(onValueChange.mock.calls.every(([, details]) => details.event instanceof TouchEvent)).toBe(true);
    expect(onChangeCommitted).not.toHaveBeenCalled();
    expect(screen.getByRole('slider')).toHaveAttribute('aria-valuenow', '50');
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

  // R1-9 F2: a rejected value must not reach onChangeCommitted either (keyboard and pointer, on the real thumb/track).
  it('details.cancel() also suppresses onChangeCommitted: keyboard step on the thumb', () => {
    const onChangeCommitted = vi.fn();
    render(
      <Slider
        value={50}
        min={0}
        max={100}
        onValueChange={(_value, details) => details.cancel()}
        onChangeCommitted={onChangeCommitted}
      />,
    );
    const thumb = screen.getByRole('slider');
    thumb.focus();
    fireEvent.keyDown(thumb, { key: 'ArrowRight' });
    expect(thumb.getAttribute('aria-valuenow')).toBe('50');
    expect(onChangeCommitted).not.toHaveBeenCalled();
  });

  it('details.cancel() also suppresses onChangeCommitted: pointer down and up on the thumb', () => {
    const onChangeCommitted = vi.fn();
    const { container } = render(
      <Slider
        value={50}
        min={0}
        max={100}
        onValueChange={(_value, details) => details.cancel()}
        onChangeCommitted={onChangeCommitted}
      />,
    );
    root(container);
    pointer('pointerdown', screen.getByRole('slider'), 30);
    pointer('pointerup', document, 30, 0);
    expect(screen.getByRole('slider').getAttribute('aria-valuenow')).toBe('50');
    expect(onChangeCommitted).not.toHaveBeenCalled();
  });

  it('a drag whose last move is canceled commits the last accepted value, the one on screen', () => {
    const onChangeCommitted = vi.fn();
    const { container } = render(
      <Slider
        value={50}
        min={0}
        max={100}
        onValueChange={(value, details) => {
          if (typeof value === 'number' && value > 35) details.cancel();
        }}
        onChangeCommitted={onChangeCommitted}
      />,
    );
    const el = root(container);
    pointer('pointerdown', el, 30);
    pointer('pointermove', document, 40);
    pointer('pointerup', document, 40, 0);
    expect(screen.getByRole('slider').getAttribute('aria-valuenow')).toBe('30');
    expect(onChangeCommitted).toHaveBeenCalledTimes(1);
    expect(onChangeCommitted.mock.calls[0][1]).toBe(30);
  });

  it('a rejected range press keeps the drag attached to the original thumb', () => {
    const onChangeCommitted = vi.fn();
    const { container } = render(
      <Slider
        value={[20, 80]}
        min={0}
        max={100}
        onValueChange={(_, details) => {
          if (details.reason === 'track-press') details.cancel();
        }}
        onChangeCommitted={onChangeCommitted}
      />,
    );
    root(container);
    pointer('pointerdown', screen.getAllByRole('slider')[0], 25);
    pointer('pointermove', document, 70);
    pointer('pointerup', document, 70, 0);
    expect(screen.getAllByRole('slider').map((thumb) => thumb.getAttribute('aria-valuenow'))).toEqual(['70', '80']);
    expect(onChangeCommitted.mock.calls.map(([, value]) => value)).toEqual([[70, 80]]);
  });

  it('a controlled prop update wins after a canceled keyboard request', () => {
    const onChangeCommitted = vi.fn();
    const onValueChange = vi.fn<NonNullable<SliderProps['onValueChange']>>((_value, details) => details.cancel());
    const props = { min: 0, max: 100, onValueChange, onChangeCommitted, externalControlled: true };
    const { rerender } = render(<Slider value={50} {...props} />);
    const thumb = screen.getByRole('slider');
    fireEvent.keyDown(thumb, { key: 'ArrowRight' });
    expect(onValueChange.mock.calls.at(-1)?.[0]).toBe(51);
    expect(onChangeCommitted).not.toHaveBeenCalled();

    rerender(<Slider value={60} {...props} />);
    expect(thumb).toHaveAttribute('aria-valuenow', '60');
  });

  it('a new no-op gesture commits the current value after a prop update', () => {
    const onChangeCommitted = vi.fn();
    const props = { min: 0, max: 100, onChangeCommitted };
    const { container, rerender } = render(<Slider value={50} {...props} />);
    const el = root(container);
    pointer('pointerdown', el, 30);
    pointer('pointerup', document, 30, 0);
    expect(onChangeCommitted.mock.calls.at(-1)?.[1]).toBe(30);

    rerender(<Slider value={100} {...props} />);
    fireEvent.keyDown(screen.getByRole('slider'), { key: 'ArrowRight' });
    expect(onChangeCommitted.mock.calls.at(-1)?.[1]).toBe(100);
    pointer('pointerdown', el, 100);
    pointer('pointerup', document, 100, 0);
    expect(onChangeCommitted.mock.calls.at(-1)?.[1]).toBe(100);
  });

  it('without cancel, keyboard and pointer still commit the new value', () => {
    const onChangeCommitted = vi.fn();
    const { container } = render(
      <Slider value={50} min={0} max={100} onValueChange={() => {}} onChangeCommitted={onChangeCommitted} />,
    );
    fireEvent.keyDown(screen.getByRole('slider'), { key: 'ArrowRight' });
    expect(onChangeCommitted.mock.calls.at(-1)?.[1]).toBe(51);
    const el = root(container);
    pointer('pointerdown', el, 30);
    pointer('pointerup', document, 30, 0);
    expect(onChangeCommitted.mock.calls.at(-1)?.[1]).toBe(30);
  });
});
