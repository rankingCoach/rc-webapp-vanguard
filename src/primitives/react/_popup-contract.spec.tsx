import { act, cleanup, render } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sideOfPlacement } from '../core/popup-vars';
import { MenuOption } from './Menu/MenuOption';
import { MenuPopup } from './Menu/MenuPopup';
import { OwnPopper } from './Popper/Popper';

/**
 * UI SDK popup contract (arch stream gap 2, review rows 6-7) on Vanguard's two popup paths:
 * - OwnPopper (Tooltip, Autocomplete listbox, DatePicker/DateRangePicker popovers, DropdownMenu, PopoverPopper,
 *   PopoverModal)
 * - MenuPopup (Menu, Select)
 * Each sets `--anchor-width`, `--available-height`, `data-side` and `data-open` on its popup element. Values only:
 * nothing in Vanguard's CSS reads them.
 */
const rect = (x: number, y: number, w: number, h: number) =>
  ({ x, y, left: x, top: y, width: w, height: h, right: x + w, bottom: y + h, toJSON: () => ({}) }) as DOMRect;

const anchors: HTMLElement[] = [];
const makeAnchor = () => {
  const anchor = document.createElement('button');
  anchors.push(anchor);
  document.body.appendChild(anchor);
  anchor.getBoundingClientRect = () => rect(100, 100, 120, 40);
  return anchor;
};

afterEach(() => {
  cleanup();
  for (const anchor of anchors.splice(0)) anchor.remove();
  vi.useRealTimers();
});

describe('OwnPopper popup contract', () => {
  it('open: anchor width, room on the side it was placed, side and open flag', () => {
    const anchor = makeAnchor();
    render(
      <OwnPopper open anchorEl={anchor} placement="bottom-start" data-testid="popup">
        {'content'}
      </OwnPopper>,
    );
    const popup = document.querySelector('[data-testid="popup"]') as HTMLElement;
    // jsdom has no layout, so the placement may flip: the side follows the placement the popper chose.
    const side = sideOfPlacement(popup.getAttribute('data-popper-placement') ?? '');
    expect(popup.getAttribute('data-side')).toBe(side);
    expect(popup.style.getPropertyValue('--anchor-width')).toBe('120px');
    expect(popup.style.getPropertyValue('--available-height')).toBe(
      side === 'bottom' ? `${window.innerHeight - 140}px` : side === 'top' ? '100px' : `${window.innerHeight}px`,
    );
    expect(popup.getAttribute('data-open')).toBe('');
  });

  it('kept mounted while closed: no open flag', () => {
    const anchor = makeAnchor();
    render(
      <OwnPopper open={false} keepMounted anchorEl={anchor} data-testid="popup">
        {'content'}
      </OwnPopper>,
    );
    const popup = document.querySelector('[data-testid="popup"]') as HTMLElement;
    expect(popup.hasAttribute('data-open')).toBe(false);
  });
});

describe('MenuPopup popup contract', () => {
  it('open: the paper carries anchor width, room from its top to the margin, and its side', () => {
    vi.useFakeTimers();
    const anchor = makeAnchor();
    render(
      <MenuPopup open anchorEl={anchor} onClose={() => undefined}>
        <MenuOption role="menuitem">{'One'}</MenuOption>
      </MenuPopup>,
    );
    act(() => vi.advanceTimersByTime(400));
    const paper = document.querySelector('[data-slot="menu-paper"]') as HTMLElement;
    const top = Number.parseFloat(paper.style.top);
    expect(paper.style.getPropertyValue('--anchor-width')).toBe('120px');
    expect(paper.style.getPropertyValue('--available-height')).toBe(`${window.innerHeight - top - 16}px`);
    expect(paper.getAttribute('data-side')).toBe('bottom');
    expect(document.querySelector('[data-slot="menu-popup"]')?.getAttribute('data-open')).toBe('');
  });
});
