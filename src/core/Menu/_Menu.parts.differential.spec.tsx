import { act, fireEvent, render } from '@testing-library/react';
import { IconNames } from '@vanguard/Icon/IconNames';
import { MenuItem } from '@vanguard/MenuItem/MenuItem';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MenuMonolithReference } from './_Menu.monolith.reference';
import { LEGACY_REASON_TO_CHANGE_REASON } from '../../primitives/core/change-details';
import { Menu, MenuProps } from './Menu';

/**
 * Arch stream gap 1 (plan §41.4, watchdog ruling (c)): `Menu`, now built on its own parts (Root + Popup + Item), renders
 * byte-identically to the frozen monolith (`_Menu.monolith.reference.tsx`, Menu.tsx at d7c28bca) for the rc-webapp
 * Menu shapes, through an interaction: open, ArrowDown ×2, Enter, Escape, close. Compared per step: body innerHTML,
 * the focused element and the onClose / item click calls. The only normalization is React's useId token (`_r_…_`),
 * which two separate mounts cannot share; the z-index ledger is empty again after each unmount.
 */
type Impl = 'parts' | 'monolith';
type Shape = [string, Partial<MenuProps>];

const SHAPES: Shape[] = [
  [
    'items with icons, right origins, testId (GoogleAdsResponsiveSearchAdSummary shape)',
    {
      testId: 'menu',
      anchorOrigin: { vertical: 'bottom', horizontal: 'right' },
      transformOrigin: { vertical: 'top', horizontal: 'right' },
      items: [
        { key: 'refresh', children: 'Refresh', icon: IconNames.refresh },
        { key: 'remove', children: 'Remove', icon: IconNames.trash },
      ],
    },
  ],
  [
    'children, paper className via slotProps, width',
    {
      width: 240,
      slotProps: { paper: { className: 'consumer-paper' } },
      children: [<MenuItem key="a">{'Alpha'}</MenuItem>, <MenuItem key="b">{'Beta'}</MenuItem>],
    },
  ],
  [
    'legacy PaperProps alias, disableEscapeKeyDown',
    {
      PaperProps: { className: 'legacy-paper' },
      disableEscapeKeyDown: true,
      items: [
        { key: 'one', children: 'One' },
        { key: 'two', children: 'Two' },
      ],
    } as Partial<MenuProps>,
  ],
  [
    'selected item and default origins',
    {
      items: [
        { key: 'x', children: 'X' },
        { key: 'y', children: 'Y', selected: true },
      ],
    },
  ],
];

const normalize = (html: string) => html.replace(/_r_[0-9a-z]+_/g, 'ID');

let anchor: HTMLElement;
beforeEach(() => {
  vi.useFakeTimers();
  anchor = document.createElement('button');
  anchor.textContent = 'anchor';
  document.body.appendChild(anchor);
});
afterEach(() => {
  anchor.remove();
  vi.useRealTimers();
});

const run = (impl: Impl, shape: Partial<MenuProps>) => {
  const calls: string[] = [];
  const Component = (impl === 'parts' ? Menu : MenuMonolithReference) as React.ComponentType<MenuProps>;
  const props = (open: boolean): MenuProps =>
    ({
      ...shape,
      open,
      anchorEl: anchor,
      // 5.0: the parts Menu reports onOpenChange with ui-sdk reasons; the frozen 4.x reference reports onClose with MUI
      // reasons, mapped here so the call traces stay comparable.
      ...(impl === 'parts'
        ? { onOpenChange: (next: boolean, d: { reason: string }) => !next && calls.push(`close:${d.reason}`) }
        : {
            onClose: (_event: unknown, reason: string) => calls.push(`close:${LEGACY_REASON_TO_CHANGE_REASON[reason]}`),
          }),
    }) as MenuProps;
  const trace: { step: string; html: string; focus: string | null; calls: string[] }[] = [];
  const snap = (step: string) =>
    trace.push({
      step,
      html: normalize(document.body.innerHTML),
      focus: (document.activeElement as HTMLElement | null)?.textContent ?? null,
      calls: calls.splice(0),
    });
  const key = (k: string) =>
    act(() => {
      fireEvent.keyDown(document.activeElement ?? document.body, { key: k });
      vi.advanceTimersByTime(50);
    });
  const view = render(<Component {...props(true)} />);
  act(() => vi.advanceTimersByTime(400));
  snap('open');
  key('ArrowDown');
  snap('ArrowDown 1');
  key('ArrowDown');
  snap('ArrowDown 2');
  key('Enter');
  snap('Enter');
  key('Escape');
  snap('Escape');
  view.rerender(<Component {...props(false)} />);
  act(() => vi.advanceTimersByTime(400));
  snap('closed');
  view.unmount();
  view.container.remove(); // the next run starts from the same body
  return trace;
};

describe('Menu built on its parts equals the frozen monolith', () => {
  it.each(SHAPES)('%s', (_name, shape) => {
    const monolith = run('monolith', shape);
    const parts = run('parts', shape);
    expect(parts).toEqual(monolith);
  });
});
