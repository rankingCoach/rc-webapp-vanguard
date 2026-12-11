import fs from 'node:fs';
import path from 'node:path';
import { act, fireEvent, render } from '@testing-library/react';
import React, { createRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Menu } from './Menu';
import type { MenuOpenChangeDetails } from './MenuParts';
import { LEGACY_REASON_TO_CHANGE_REASON } from '../../primitives/core/change-details';

/**
 * Menu compound parts (arch stream gap 1, plan §41; watchdog rulings (a), (b), (e)): what only the composition can do.
 * Menu.Trigger toggles and anchors the popup; onOpenChange(open, { reason, event }); uncontrolled defaultOpen;
 * the Trigger's `render` prop keeps a consumer ref, className and handler. The statics are the parts.
 */
beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const popup = () => document.querySelector('[data-slot="menu-popup"]');

const Composed = (props: {
  onOpenChange?: (open: boolean, details: MenuOpenChangeDetails) => void;
  defaultOpen?: boolean;
}) => (
  <Menu.Root onOpenChange={props.onOpenChange} defaultOpen={props.defaultOpen}>
    <Menu.Trigger>{'Actions'}</Menu.Trigger>
    <Menu.Popup>
      <Menu.Item>{'One'}</Menu.Item>
      <Menu.Item>{'Two'}</Menu.Item>
    </Menu.Popup>
  </Menu.Root>
);

describe('Menu parts', () => {
  it('Trigger opens (reason trigger-press), anchors the popup, and Escape closes it (reason escape-key)', () => {
    const changes: [boolean, string][] = [];
    const { getByText } = render(<Composed onOpenChange={(open, d) => changes.push([open, d.reason])} />);
    const trigger = getByText('Actions');
    expect(trigger.getAttribute('data-slot')).toBe('menu-trigger');
    expect(trigger.getAttribute('aria-haspopup')).toBe('menu');
    expect(popup()).toBeNull();
    act(() => {
      fireEvent.click(trigger);
      vi.advanceTimersByTime(400);
    });
    expect(popup()).not.toBeNull();
    expect(trigger.getAttribute('data-open')).toBe('');
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    act(() => {
      fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
      vi.advanceTimersByTime(400);
    });
    expect(changes).toEqual([
      [true, 'trigger-press'],
      [false, 'escape-key'],
    ]);
    expect(trigger.hasAttribute('data-open')).toBe(false);
  });

  it('defaultOpen renders it open without a trigger click', () => {
    render(<Composed defaultOpen />);
    act(() => vi.advanceTimersByTime(400));
    expect(popup()).not.toBeNull();
  });

  it('cancel() on a close (Escape, outside press) keeps an uncontrolled menu open: popup, trigger state and focus stay', () => {
    const reasons: string[] = [];
    const { getByText } = render(
      <Composed
        defaultOpen
        onOpenChange={(open, d) => {
          reasons.push(d.reason);
          if (!open) d.cancel();
        }}
      />,
    );
    act(() => vi.advanceTimersByTime(400));
    const trigger = getByText('Actions');
    const focused = document.activeElement;
    act(() => {
      fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
      vi.advanceTimersByTime(400);
    });
    const backdrop = popup()?.querySelector('[data-slot="modal-backdrop"]');
    expect(backdrop).toBeTruthy();
    act(() => {
      fireEvent.click(backdrop!);
      vi.advanceTimersByTime(400);
    });
    expect(reasons).toEqual(['escape-key', 'outside-press']);
    expect(popup()).not.toBeNull();
    expect(trigger.getAttribute('data-open')).toBe('');
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(focused);
  });

  it('controlled open: the Root follows the prop, not the trigger', () => {
    const changes: boolean[] = [];
    const view = render(
      <Menu.Root open={false} onOpenChange={(open) => changes.push(open)}>
        <Menu.Trigger>{'Actions'}</Menu.Trigger>
        <Menu.Popup>
          <Menu.Item>{'One'}</Menu.Item>
        </Menu.Popup>
      </Menu.Root>,
    );
    act(() => {
      fireEvent.click(view.getByText('Actions'));
      vi.advanceTimersByTime(400);
    });
    expect(changes).toEqual([true]);
    expect(popup()).toBeNull();
  });

  it('Trigger render prop: consumer ref, className and handler kept; preventDefault skips the toggle', () => {
    const ref = createRef<HTMLAnchorElement>();
    const clicks: string[] = [];
    const view = render(
      <Menu.Root>
        <Menu.Trigger
          render={
            <a
              href="#menu"
              ref={ref}
              className="consumer"
              onClick={(event) => {
                clicks.push('consumer');
                event.preventDefault();
              }}
            />
          }
        >
          {'Open'}
        </Menu.Trigger>
        <Menu.Popup>
          <Menu.Item>{'One'}</Menu.Item>
        </Menu.Popup>
      </Menu.Root>,
    );
    const anchor = view.getByText('Open');
    expect(anchor.tagName).toBe('A');
    expect(ref.current).toBe(anchor);
    expect(anchor.className).toBe('consumer');
    expect(anchor.getAttribute('data-slot')).toBe('menu-trigger');
    act(() => {
      fireEvent.click(anchor);
      vi.advanceTimersByTime(400);
    });
    expect(clicks).toEqual(['consumer']);
    expect(popup()).toBeNull();
  });

  it('every documented onOpenChange reason is one the parts emit (Trigger + MenuPopup/ModalHost close reasons)', () => {
    const literals = (file: string, start: RegExp) => {
      const source = fs.readFileSync(path.join(__dirname, file), 'utf8');
      const line = source.split('\n').find((l) => start.test(l)) ?? '';
      return [...line.matchAll(/'([^']+)'/g)].map((m) => m[1]).sort();
    };
    const documented = literals('MenuParts.tsx', /^export type MenuOpenChangeReason/);
    const modal = literals('../../primitives/react/Modal/ModalHost.tsx', /^export type ModalCloseReason/);
    expect(modal.length).toBeGreaterThan(0);
    expect(modal.every((r) => r in LEGACY_REASON_TO_CHANGE_REASON)).toBe(true);
    expect(documented).toEqual(['trigger-press', ...modal.map((r) => LEGACY_REASON_TO_CHANGE_REASON[r])].sort());
  });

  it('onOpenChange details: native event, source, and cancel() keeps an uncontrolled menu as it is', () => {
    const seen: { reason: string; event?: Event; source: string }[] = [];
    const { getByText } = render(
      <Menu.Root
        onOpenChange={(_open, d) => {
          seen.push({ reason: d.reason, event: d.event, source: d.source });
          d.cancel();
        }}
      >
        <Menu.Trigger>{'Actions'}</Menu.Trigger>
        <Menu.Popup>
          <Menu.Item>{'One'}</Menu.Item>
        </Menu.Popup>
      </Menu.Root>,
    );
    const trigger = getByText('Actions');
    act(() => {
      fireEvent.click(trigger);
      vi.advanceTimersByTime(400);
    });
    expect(popup()).toBeNull();
    expect(trigger.hasAttribute('data-open')).toBe(false);
    expect(seen).toHaveLength(1);
    expect(seen[0].reason).toBe('trigger-press');
    expect(seen[0].event).toBeInstanceOf(MouseEvent);
    expect(seen[0].source).toBe('mouse');
  });

  it('the statics are plain functions (no Proxy) and Menu keeps its call signature', () => {
    expect(typeof Menu).toBe('function');
    expect(typeof Menu.Root).toBe('function');
    expect(typeof Menu.Trigger).toBe('function');
    expect(typeof Menu.Popup).toBe('function');
    expect(typeof Menu.Item).toBe('function');
  });
});
