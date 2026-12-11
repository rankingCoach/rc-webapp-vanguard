import { fireEvent, render } from '@testing-library/react';
import React, { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { mergePartProps, renderPartElement } from './render-element';

/**
 * `render` prop helper (arch stream gap 1, plan §41.5; watchdog ruling (e)): merge order, refs, handler chain with
 * preventDefault skipping the part's handler, the part's data attributes kept, and a consumer element that already
 * has a ref, a className and a handler keeps all three.
 */
const partProps = (onClick: () => void) => ({
  className: 'part',
  style: { color: 'red', margin: 1 },
  'data-slot': 'menu-trigger',
  'data-open': '',
  'aria-expanded': true,
  onClick,
  children: 'Part label',
});

describe('renderPartElement', () => {
  it('default tag: the part props and the ref land on it', () => {
    const ref = createRef<HTMLElement>();
    const { container } = render(
      renderPartElement(
        'button',
        partProps(() => undefined),
        undefined,
        {},
        ref,
      ),
    );
    const button = container.querySelector('button') as HTMLButtonElement;
    expect(button.className).toBe('part');
    expect(button.getAttribute('data-slot')).toBe('menu-trigger');
    expect(ref.current).toBe(button);
  });

  it('element render: consumer ref, className and handler are all kept; part ref and handler too', () => {
    const partRef = createRef<HTMLElement>();
    const consumerRef = createRef<HTMLAnchorElement>();
    const order: string[] = [];
    const element = renderPartElement(
      'button',
      partProps(() => order.push('part')),
      <a href="#x" ref={consumerRef} className="consumer" onClick={() => order.push('consumer')} />,
      {},
      partRef,
    );
    const { container } = render(element);
    const anchor = container.querySelector('a') as HTMLAnchorElement;
    expect(anchor.className).toBe('part consumer');
    expect(partRef.current).toBe(anchor);
    expect(consumerRef.current).toBe(anchor);
    fireEvent.click(anchor);
    expect(order).toEqual(['consumer', 'part']);
    expect(anchor.textContent).toBe('Part label');
  });

  it('preventDefault in the consumer handler skips the part handler', () => {
    const part = vi.fn();
    const { container } = render(
      renderPartElement(
        'button',
        partProps(part),
        <button type="button" onClick={(event) => event.preventDefault()} />,
        {},
        undefined,
      ),
    );
    fireEvent.click(container.querySelector('button') as HTMLButtonElement);
    expect(part).not.toHaveBeenCalled();
  });

  it('function render receives the merged props (with ref) and the state', () => {
    const ref = createRef<HTMLElement>();
    const { container } = render(
      renderPartElement(
        'button',
        partProps(() => undefined),
        (props, state: { open: boolean }) => (
          <span {...(props as object)} data-state={state.open ? 'open' : 'closed'} />
        ),
        { open: true },
        ref,
      ),
    );
    const span = container.querySelector('span') as HTMLSpanElement;
    expect(span.getAttribute('data-state')).toBe('open');
    expect(span.getAttribute('data-slot')).toBe('menu-trigger');
    expect(ref.current).toBe(span);
  });
});

describe('mergePartProps', () => {
  it('style merges consumer last; the part data attributes win; other props: consumer wins', () => {
    const merged = mergePartProps(
      { style: { color: 'red', margin: 1 }, 'data-slot': 'menu-trigger', title: 'part' },
      { style: { color: 'blue' }, 'data-slot': 'consumer', 'data-extra': 'x', title: 'consumer' },
    );
    expect(merged.style).toEqual({ color: 'blue', margin: 1 });
    expect(merged['data-slot']).toBe('menu-trigger');
    expect(merged['data-extra']).toBe('x');
    expect(merged.title).toBe('consumer');
  });
});
