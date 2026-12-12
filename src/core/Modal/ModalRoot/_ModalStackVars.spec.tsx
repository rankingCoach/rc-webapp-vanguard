import { render } from '@test-utils/test-utils';
import { act, cleanup } from '@testing-library/react';
import React from 'react';
import { Globals } from 'react-spring';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { Modal } from '../Modal';
import { ModalProvider } from '../ModalContext';
import { ModalService } from '../ModalService';
import { ModalRoot } from './ModalRoot';

/**
 * R1-24 item 5 (G3's hostless find): Modal.scss reads --modal-stack-top/side/bottom/radius on stacked fullscreen
 * panels; ModalRoot.scss defines them on `.modalRoot-stacked` (and `.modalRoot-tabbed`). The hostless gate counts an
 * element-scoped definition for its own sheet only, so it listed them as defined nowhere. This render proves every
 * stacked panel sits inside a root that defines them (inherited custom properties).
 */
beforeAll(() => {
  Globals.assign({ skipAnimation: true });
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(async () => {
  await act(async () => {
    ModalService.closeAllModals();
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  cleanup();
  ModalService.__resetForTests();
  document.body.style.overflow = '';
  document.body.style.marginRight = '';
});

const DEFINING_ROOT = /\bmodalRoot-(stacked|tabbed)\b/;

describe('stacked fullscreen panels inherit --modal-stack-* from their root', () => {
  test.each([
    ['expanded', false],
    ['compactable', true],
  ])('%s BAM stack: every .rc-modal.modal-stacked is inside .modalRoot-stacked', (_, allowCompact) => {
    render(
      <ModalProvider>
        <ModalRoot />
      </ModalProvider>,
    );
    act(() => {
      ModalService.setStackingEnabled(true);
      for (let i = 0; i < 3; i += 1) {
        ModalService.open(<Modal fullscreen />, { fullscreen: true, allowCompact, allowStacking: true });
      }
    });
    const panels = [...document.querySelectorAll('.rc-modal.modal-stacked')];
    expect(panels.length).toBeGreaterThan(0);
    for (const panel of panels) {
      expect(panel.closest('.modalRoot')?.className).toMatch(DEFINING_ROOT);
    }
  });
});
