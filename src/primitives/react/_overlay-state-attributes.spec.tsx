import { act, cleanup, render } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Backdrop } from './Backdrop/Backdrop';
import { Drawer } from './Drawer/Drawer';
import { ModalHost } from './Modal/ModalHost';
import { Snackbar } from './Snackbar/Snackbar';

/**
 * UI SDK state attributes (arch stream gap 2, review row 6) on the overlay primitives: `data-open` while open
 * (present-or-absent, never "false"); the Drawer paper also names its part and its side. Additive: the MUI classes
 * (`MuiModal-hidden`, `MuiDrawer-anchor*`) stay.
 */
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('overlay primitives state attributes', () => {
  it('ModalHost: root and backdrop carry data-open while open', () => {
    render(
      <ModalHost open onClose={() => undefined}>
        <div>{'content'}</div>
      </ModalHost>,
    );
    const root = document.querySelector('.MuiModal-root') as HTMLElement;
    expect(root.getAttribute('data-open')).toBe('');
    expect(document.querySelector('[data-slot="modal-backdrop"]')?.getAttribute('data-open')).toBe('');
  });

  it('ModalHost closing (exit transition running): no data-open', () => {
    render(
      <ModalHost open={false} exiting onClose={() => undefined}>
        <div>{'content'}</div>
      </ModalHost>,
    );
    const root = document.querySelector('.MuiModal-root') as HTMLElement;
    expect(root.hasAttribute('data-open')).toBe(false);
  });

  it('Backdrop: data-open follows open', () => {
    const view = render(<Backdrop open />);
    expect(view.container.querySelector('[data-slot="backdrop"]')?.getAttribute('data-open')).toBe('');
    view.rerender(<Backdrop open={false} />);
    expect(view.container.querySelector('[data-slot="backdrop"]')?.hasAttribute('data-open')).toBe(false);
  });

  it('Drawer paper: slot, side and data-open (permanent drawers are always open)', () => {
    vi.useFakeTimers();
    render(
      <Drawer open anchor="right" onClose={() => undefined}>
        {'temporary'}
      </Drawer>,
    );
    act(() => vi.advanceTimersByTime(500));
    const temporary = document.querySelector('.MuiDrawer-paper') as HTMLElement;
    expect(temporary.getAttribute('data-slot')).toBe('drawer-paper');
    expect(temporary.getAttribute('data-side')).toBe('right');
    expect(temporary.getAttribute('data-open')).toBe('');
    cleanup();
    const permanent = render(
      <Drawer variant="permanent" anchor="left">
        {'docked'}
      </Drawer>,
    );
    const docked = permanent.container.querySelector('.MuiDrawer-paper') as HTMLElement;
    expect(docked.getAttribute('data-side')).toBe('left');
    expect(docked.getAttribute('data-open')).toBe('');
  });

  it('Snackbar: data-open while open', () => {
    render(<Snackbar open message={'Saved'} />);
    expect(document.querySelector('[data-slot="snackbar"]')?.getAttribute('data-open')).toBe('');
  });
});
