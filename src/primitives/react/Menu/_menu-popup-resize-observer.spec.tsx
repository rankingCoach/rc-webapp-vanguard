import { act, render } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MenuOption } from './MenuOption';
import { MenuPopup } from './MenuPopup';

// Lifecycle of the paper ResizeObserver (re-position when the paper grows after its first positioning, e.g. late item
// icons): created only while open, disconnected on close and on unmount, and repeated callbacks write a bounded number
// of positions (no resize → reposition → resize loop).
class FakeResizeObserver {
  static instances: FakeResizeObserver[] = [];
  observed: Element[] = [];
  disconnected = false;
  constructor(readonly callback: ResizeObserverCallback) {
    FakeResizeObserver.instances.push(this);
  }
  observe(target: Element) {
    this.observed.push(target);
  }
  unobserve() {}
  disconnect() {
    this.disconnected = true;
  }
  fire() {
    this.callback([], this as unknown as ResizeObserver);
  }
}

const ORIGIN = { vertical: 'top', horizontal: 'right' } as const;
const ANCHOR = { vertical: 'bottom', horizontal: 'right' } as const;
const Probe = ({ open, anchor }: { open: boolean; anchor: HTMLElement }) => (
  <MenuPopup open={open} anchorEl={anchor} onClose={() => undefined} anchorOrigin={ANCHOR} transformOrigin={ORIGIN}>
    <MenuOption role="menuitem">{'One'}</MenuOption>
  </MenuPopup>
);

const live = () => FakeResizeObserver.instances.filter((o) => !o.disconnected);

describe('MenuPopup paper ResizeObserver', () => {
  let anchor: HTMLElement;
  beforeEach(() => {
    vi.useFakeTimers();
    FakeResizeObserver.instances = [];
    vi.stubGlobal('ResizeObserver', FakeResizeObserver);
    anchor = document.createElement('button');
    // jsdom has no layout: give the anchor a right edge so a wider paper (transformOrigin right) moves left.
    anchor.getBoundingClientRect = () =>
      ({
        left: 500,
        right: 600,
        top: 40,
        bottom: 76,
        width: 100,
        height: 36,
        x: 500,
        y: 40,
        toJSON: () => ({}),
      }) as DOMRect;
    document.body.appendChild(anchor);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    anchor.remove();
  });

  it('creates no observer while closed', () => {
    const view = render(<Probe open={false} anchor={anchor} />);
    expect(FakeResizeObserver.instances).toHaveLength(0);
    view.unmount();
  });

  it('observes the paper while open and disconnects on close', () => {
    const view = render(<Probe open anchor={anchor} />);
    expect(live()).toHaveLength(1);
    const paper = document.querySelector('.MuiPaper-root') as HTMLElement;
    expect(live()[0].observed).toEqual([paper]);
    view.rerender(<Probe open={false} anchor={anchor} />);
    expect(live()).toHaveLength(0);
    act(() => vi.advanceTimersByTime(500));
    view.unmount();
  });

  it('disconnects on unmount while open', () => {
    const view = render(<Probe open anchor={anchor} />);
    expect(live()).toHaveLength(1);
    view.unmount();
    expect(live()).toHaveLength(0);
  });

  it('re-positions once when the paper grows; repeated callbacks without a size change write nothing', () => {
    const view = render(<Probe open anchor={anchor} />);
    const paper = document.querySelector('.MuiPaper-root') as HTMLElement;
    const writes: string[] = [];
    const style = paper.style;
    let left = style.left;
    Object.defineProperty(style, 'left', {
      configurable: true,
      get: () => left,
      set: (value: string) => {
        writes.push(value);
        left = value;
      },
    });
    const observer = live()[0];
    for (let i = 0; i < 5; i += 1) act(() => observer.fire());
    expect(writes).toHaveLength(0);
    Object.defineProperty(paper, 'offsetWidth', { configurable: true, get: () => 216 });
    for (let i = 0; i < 5; i += 1) act(() => observer.fire());
    expect(writes).toHaveLength(1);
    view.unmount();
  });
});
