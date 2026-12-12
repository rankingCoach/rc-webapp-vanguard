import { appScreen, cleanup, fireEvent, render } from '@test-utils/test-utils';
import userEvent from '@testing-library/user-event';
import { Modal } from '@vanguard/Modal/Modal';
import React from 'react';
import { createPortal } from 'react-dom';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { ModalHeader } from './Modalheader/ModalHeader';
import { act, waitFor, within } from '@testing-library/react';
import { ModalService } from './ModalService';
import { ConfirmModal } from '../StandardModals/ConfirmModal/ConfirmModal';
import { ModalPresentation } from './ModalRoot/ModalTransition/ModalPresentation';
import { afterEach, describe, expect, test, vi } from 'vitest';

const CLOSE_BTN = 'modal-close-cta';

afterEach(() => {
  cleanup();
  ModalService.__resetForTests();
});

describe('Modal dialog semantics', () => {
  test('expanded Modal only claims page modality when the host opts in', async () => {
    const user = userEvent.setup();
    const modal = (modalAria: boolean) => (
      <>
        <Modal aria-label="Editor" aria-modal={modalAria}><button>Inside editor</button></Modal>
        <button>Outside editor</button>
      </>
    );
    const { rerender } = render(modal(false));
    const dialog = appScreen.getByRole('dialog', { name: 'Editor' });
    expect(dialog).not.toHaveAttribute('aria-modal');
    appScreen.getByRole('button', { name: 'Inside editor' }).focus();
    await user.tab();
    expect(appScreen.getByRole('button', { name: 'Outside editor' })).toHaveFocus();

    rerender(modal(true));
    expect(dialog).toHaveAttribute('aria-modal', 'true');
  });

  test('compact windows suppress host-provided aria-modal until expanded', () => {
    const modal = (compact: boolean) => (
      <ModalPresentation modalId="bam" allowCompact isCompact={compact} stacked={false} active>
        <Modal fullscreen aria-label="Floating editor" aria-modal />
      </ModalPresentation>
    );
    const { rerender } = render(modal(true));
    const dialog = appScreen.getByRole('dialog', { name: 'Floating editor' });
    expect(dialog).not.toHaveAttribute('aria-modal');

    rerender(modal(false));
    expect(dialog).toHaveAttribute('aria-modal', 'true');
  });

  test('ignores titles hidden by CSS and resolves the remaining heading after a class change', async () => {
    const { container } = render(
      <>
        <style>{'.hide-dialog-title { display: none; }'}</style>
        <Modal>
          <div className="hide-dialog-title" data-testid="mobile-title-wrap"><h2>Mobile editor</h2></div>
          <div data-testid="desktop-title-wrap"><h2>Desktop editor</h2></div>
        </Modal>
      </>,
    );
    expect(appScreen.getByRole('dialog', { name: 'Desktop editor' })).toBeInTheDocument();

    within(container).getByTestId('mobile-title-wrap').classList.remove('hide-dialog-title');
    within(container).getByTestId('desktop-title-wrap').style.display = 'none';
    expect(await appScreen.findByRole('dialog', { name: 'Mobile editor' })).toBeInTheDocument();
  });

  test('names the dialog after its visible header title and updates the relationship when the title changes', async () => {
    const { rerender } = render(<Modal><ModalHeader title="Rename campaign" /></Modal>);
    const dialog = appScreen.getByRole('dialog', { name: 'Rename campaign' });
    const heading = within(dialog).getByRole('heading', { name: 'Rename campaign' });
    expect(dialog).not.toHaveAttribute('aria-modal');
    expect(dialog).toHaveAttribute('aria-labelledby', heading.id);

    rerender(<Modal><ModalHeader><h2>Other title</h2></ModalHeader></Modal>);
    expect(await appScreen.findByRole('dialog', { name: 'Other title' })).toBe(dialog);

    rerender(<Modal><p>Body only</p></Modal>);
    await waitFor(() => expect(appScreen.getByRole('dialog', { name: 'Dialog' })).toBe(dialog));
    expect(dialog).not.toHaveAttribute('aria-labelledby');
  });

  test('renders exactly one named dialog for a confirmation', () => {
    render(<ConfirmModal title="Delete campaign" message="This cannot be undone." close={vi.fn()} />);
    expect(appScreen.getByRole('dialog', { name: 'Delete campaign' })).not.toHaveAttribute('aria-modal');
    expect(appScreen.getAllByRole('dialog')).toHaveLength(1);
  });

  test('renders explicit custom names in server HTML without generating a competing label', () => {
    const container = document.createElement('div');
    container.innerHTML = renderToString(
      <div>
        <Modal aria-labelledby="custom-title"><h2 id="custom-title">Custom title</h2></Modal>
        <Modal aria-label="Export report" aria-modal><p>Body</p></Modal>
      </div>,
    );
    document.body.append(container);
    try {
      expect(within(container).getByRole('dialog', { name: 'Custom title' })).toHaveAttribute('aria-labelledby', 'custom-title');
      expect(within(container).getByRole('dialog', { name: 'Export report' })).toHaveAttribute('aria-modal', 'true');
    } finally {
      container.remove();
    }
  });

  test('names nested dialogs independently without treating an inner heading as the outer title', () => {
    render(
      <Modal>
        <Modal><h2>Nested form</h2></Modal>
      </Modal>,
    );
    const outer = appScreen.getByRole('dialog', { name: 'Dialog' });
    const inner = within(outer).getByRole('dialog', { name: 'Nested form' });
    expect(inner).not.toHaveAttribute('aria-modal');
    expect(appScreen.getAllByRole('dialog')).toHaveLength(2);
  });
});

describe('nested service modals', () => {
  test.each([false, true])('an inner modal cannot change the BAM and only it closes on Escape (initial: %s)', (initial) => {
    ModalService.setStackingEnabled(true);
    const id = ModalService.open(<div />, { fullscreen: true, allowCompact: true });
    ModalService.setCompactMode(true);
    const outerClose = vi.fn();
    const innerClose = vi.fn();
    const tree = (inner: boolean) => <div className="modalRoot" data-modal-id={id}>
      <ModalPresentation modalId={id} allowCompact isCompact stacked active>
        <Modal fullscreen onClose={outerClose} testId="outer-bam">
          {inner && <Modal fullscreen={false} onClose={innerClose} testId="inner-modal" />}
        </Modal>
      </ModalPresentation>
    </div>;
    const { rerender } = render(tree(initial));
    if (!initial) rerender(tree(true));
    expect(ModalService.getModalComponent(id).isFullscreen).toBe(true);
    expect(ModalService.getModalComponent(id).isCompact).toBe(true);
    expect(ModalService.getBamIds()).toContain(id);
    expect(appScreen.getByTestId('inner-modal').classList.contains('modal-compact')).toBe(false);
    expect(appScreen.getByTestId('inner-modal').classList.contains('modal-stacked')).toBe(false);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(innerClose).toHaveBeenCalledTimes(1);
    expect(outerClose).not.toHaveBeenCalled();
    rerender(tree(false));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(outerClose).toHaveBeenCalledTimes(1);
  });
});

describe('Modal backdrop', () => {
  test('dimmed by default: no immersive class, the close button is the usual one', () => {
    render(
      <Modal onClose={vi.fn()} testId="plain-modal">
        <div>content</div>
      </Modal>,
    );

    expect(appScreen.getByTestId('plain-modal').classList.contains('modal-backdrop-immersive')).toBe(false);
  });

  test('backdrop="immersive" adds the immersive class', () => {
    render(
      <Modal onClose={vi.fn()} backdrop="immersive" testId="immersive-modal">
        <div>content</div>
      </Modal>,
    );

    expect(appScreen.getByTestId('immersive-modal').classList.contains('modal-backdrop-immersive')).toBe(true);
    expect(appScreen.queryByTestId(CLOSE_BTN)).not.toBeNull();
  });
});

describe('Modal close button', () => {
  test.each([null, '', 'shadcn'])('renders one named close for a composed modal in look %s', async (look) => {
    const attribute = 'data-design-language';
    const previous = document.body.getAttribute(attribute);
    if (look === null) document.body.removeAttribute(attribute);
    else document.body.setAttribute(attribute, look);
    vi.stubGlobal('TranslationsData', { Close: 'Schließen' });
    try {
      const managed = vi.fn();
      const header = vi.fn();
      const { rerender } = render(
        <Modal onClose={managed} testId="close-owner">
          <ModalHeader closeFn={header} />
        </Modal>,
      );
      const dialog = within(appScreen.getByTestId('close-owner'));
      expect(dialog.getAllByRole('button')).toHaveLength(1);
      expect(dialog.queryByTestId('modal-close-header-cta_button')).not.toBeInTheDocument();
      await userEvent.click(dialog.getByRole('button', { name: 'Schließen' }));
      expect(managed).toHaveBeenCalledOnce();
      expect(header).not.toHaveBeenCalled();

      rerender(
        <Modal onClose={managed} showCloseButton={false} testId="close-owner">
          <ModalHeader closeFn={header} />
        </Modal>,
      );
      expect(dialog.getAllByRole('button')).toHaveLength(1);
      expect(dialog.queryByTestId('modal-close-cta_button')).not.toBeInTheDocument();
      await userEvent.click(dialog.getByRole('button', { name: 'Schließen' }));
      expect(header).toHaveBeenCalledOnce();
    } finally {
      vi.unstubAllGlobals();
      if (previous === null) document.body.removeAttribute(attribute);
      else document.body.setAttribute(attribute, previous);
    }
  });

  test.each([null, '', 'shadcn'])('falls back to the header when host CSS hides the managed close in look %s', (look) => {
    const attribute = 'data-design-language';
    const previous = document.body.getAttribute(attribute);
    if (look === null) document.body.removeAttribute(attribute);
    else document.body.setAttribute(attribute, look);
    try {
      const close = vi.fn();
      render(
        <>
          <style>{'.own-chrome > .modal-close-btn { display: none }'}</style>
          <Modal onClose={close} closeOnEsc={false} closeOnOutsideClick={false} modalContentClassName="own-chrome">
            <ModalHeader closeFn={close} />
          </Modal>
        </>,
      );
      const buttons = appScreen.getAllByRole('button', { name: 'Close' });
      expect(buttons).toHaveLength(1);
      const [button] = buttons;
      expect(button).toHaveAttribute('data-testid', 'modal-close-header-cta_button');
      fireEvent.click(button);
      expect(close).toHaveBeenCalledOnce();
    } finally {
      if (previous === null) document.body.removeAttribute(attribute);
      else document.body.setAttribute(attribute, previous);
    }
  });

  test('a portaled header follows its own modal and leaves a nested modal independent', () => {
    const outerClose = vi.fn();
    const innerClose = vi.fn();
    const innerHeaderClose = vi.fn();
    const portalTarget = document.createElement('div');
    document.body.append(portalTarget);
    try {
      render(
        <>
          <style>{'.own-chrome > .modal-close-btn { display: none }'}</style>
          <Modal onClose={outerClose} modalContentClassName="own-chrome">
            {createPortal(<ModalHeader closeFn={outerClose} />, portalTarget)}
            <Modal onClose={innerClose} testId="nested-close">
              <ModalHeader closeFn={innerHeaderClose} />
            </Modal>
          </Modal>
        </>,
      );
      const portaled = within(portalTarget).getByRole('button', { name: 'Close' });
      const nested = within(appScreen.getByTestId('nested-close')).getByRole('button', { name: 'Close' });
      expect(portaled).toHaveAttribute('data-testid', 'modal-close-header-cta_button');
      expect(nested).toHaveAttribute('data-testid', 'modal-close-cta_button');
      fireEvent.click(portaled);
      fireEvent.click(nested);
      expect(outerClose).toHaveBeenCalledOnce();
      expect(innerClose).toHaveBeenCalledOnce();
      expect(innerHeaderClose).not.toHaveBeenCalled();
    } finally {
      cleanup();
      portalTarget.remove();
    }
  });

  test('rechecks the managed close when outer content remounts the panel', () => {
    const close = vi.fn();
    const modal = (withOuterContent: boolean) => (
      <>
        <style>{'.own-chrome > .modal-close-btn { display: none }'}</style>
        <Modal
          onClose={close}
          modalContentClassName={withOuterContent ? 'own-chrome' : undefined}
          outerContent={withOuterContent ? <div>Navigation</div> : undefined}
        >
          <ModalHeader closeFn={close} />
        </Modal>
      </>
    );
    const { rerender } = render(modal(false));
    expect(appScreen.getByRole('button', { name: 'Close' })).toHaveAttribute('data-testid', 'modal-close-cta_button');
    rerender(modal(true));
    expect(appScreen.getByRole('button', { name: 'Close' })).toHaveAttribute('data-testid', 'modal-close-header-cta_button');
  });

  test('hydrates the server close markup before revealing the CSS fallback', async () => {
    const close = vi.fn();
    const onRecoverableError = vi.fn();
    const tree = (
      <>
        <style>{'.own-chrome > .modal-close-btn { display: none }'}</style>
        <Modal fullscreen={false} onClose={close} modalContentClassName="own-chrome">
          <ModalHeader closeFn={close} />
        </Modal>
      </>
    );
    const container = document.createElement('div');
    container.innerHTML = renderToString(tree);
    expect(container.querySelector('.modal-close-btn')).not.toBeNull();
    expect(container.querySelector('.modal-header-close-btn')).toBeNull();
    document.body.append(container);
    let root: ReturnType<typeof hydrateRoot> | undefined;
    try {
      await act(async () => { root = hydrateRoot(container, tree, { onRecoverableError }); });
      expect(within(container).getByRole('button', { name: 'Close' })).toHaveAttribute('data-testid', 'modal-close-header-cta_button');
      expect(onRecoverableError).not.toHaveBeenCalled();
    } finally {
      await act(async () => root?.unmount());
      container.remove();
    }
  });

  test('retains the close in a nested modal without its own managed close', () => {
    render(
      <Modal onClose={vi.fn()} testId="outer-close">
        <Modal testId="inner-header-close"><ModalHeader closeFn={vi.fn()} /></Modal>
      </Modal>,
    );
    expect(within(appScreen.getByTestId('inner-header-close')).getByRole('button', { name: 'Close' })).toBeVisible();
  });

  test('does not render a close button when onClose is not provided', () => {
    render(
      <Modal>
        <div>content</div>
      </Modal>,
    );

    expect(appScreen.queryByTestId(CLOSE_BTN)).toBeNull();
  });

  test('renders a close button when onClose is provided', () => {
    render(
      <Modal onClose={vi.fn()}>
        <div>content</div>
      </Modal>,
    );

    expect(appScreen.queryByTestId(CLOSE_BTN)).not.toBeNull();
  });

  test('clicking the close button calls onClose', async () => {
    const onClose = vi.fn();
    render(
      <Modal onClose={onClose}>
        <div>content</div>
      </Modal>,
    );

    const user = userEvent.setup();
    await user.click(appScreen.getByTestId(CLOSE_BTN));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('showCloseButton={false} hides the button even when onClose is provided', () => {
    render(
      <Modal onClose={vi.fn()} showCloseButton={false}>
        <div>content</div>
      </Modal>,
    );

    expect(appScreen.queryByTestId(CLOSE_BTN)).toBeNull();
  });

  test('hideCloseButtonOnMobile adds the mobile-hide class only when requested', () => {
    // The positioning classes live on the wrapper div around the Button.
    const { container, rerender } = render(
      <Modal onClose={vi.fn()}>
        <div>content</div>
      </Modal>,
    );
    expect(container.querySelector('.modal-close-btn')).not.toBeNull();
    expect(container.querySelector('.modal-close-btn-hidden-mobile')).toBeNull();

    rerender(
      <Modal onClose={vi.fn()} hideCloseButtonOnMobile>
        <div>content</div>
      </Modal>,
    );
    expect(container.querySelector('.modal-close-btn-hidden-mobile')).not.toBeNull();
  });
});

describe('Modal Esc-to-close', () => {
  test('Escape calls onClose by default', () => {
    const onClose = vi.fn();
    render(
      <Modal onClose={onClose}>
        <div>content</div>
      </Modal>,
    );

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('Escape does not call onClose when closeOnEsc is false', () => {
    const onClose = vi.fn();
    render(
      <Modal onClose={onClose} closeOnEsc={false}>
        <div>content</div>
      </Modal>,
    );

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(onClose).not.toHaveBeenCalled();
  });

  test('Escape does nothing without onClose', () => {
    render(
      <Modal>
        <div>content</div>
      </Modal>,
    );

    // No throw / no handler — just assert the modal is still mounted.
    fireEvent.keyDown(document, { key: 'Escape' });

    expect(appScreen.queryByText('content')).not.toBeNull();
  });

  test('only the topmost (last-mounted) modal closes on Escape', () => {
    const onCloseBottom = vi.fn();
    const onCloseTop = vi.fn();
    render(
      <>
        <Modal onClose={onCloseBottom}>
          <div>bottom</div>
        </Modal>
        <Modal onClose={onCloseTop}>
          <div>top</div>
        </Modal>
      </>,
    );

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(onCloseTop).toHaveBeenCalledTimes(1);
    expect(onCloseBottom).not.toHaveBeenCalled();
  });
});

describe('Modal outside-click close', () => {
  test('overlay click calls onClose by default', () => {
    const onClose = vi.fn();
    render(
      <Modal onClose={onClose} testId="overlay">
        <div>content</div>
      </Modal>,
    );

    fireEvent.click(appScreen.getByTestId('overlay'));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('clicking inside the content does not call onClose', () => {
    const onClose = vi.fn();
    render(
      <Modal onClose={onClose} testId="overlay">
        <div data-testid="inner">content</div>
      </Modal>,
    );

    fireEvent.click(appScreen.getByTestId('inner'));

    expect(onClose).not.toHaveBeenCalled();
  });

  test('overlay click does not call onClose when closeOnOutsideClick is false', () => {
    const onClose = vi.fn();
    render(
      <Modal onClose={onClose} closeOnOutsideClick={false} testId="overlay">
        <div>content</div>
      </Modal>,
    );

    fireEvent.click(appScreen.getByTestId('overlay'));

    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('Modal outerContent slot', () => {
  test('renders outer content outside the panel, inside the wrapper', () => {
    const { container } = render(
      <Modal outerContent={<button data-testid="outer-btn">nav</button>}>
        <div>content</div>
      </Modal>,
    );

    const outer = container.querySelector('.modal-content-wrapper > .modal-outer-content');
    expect(outer).not.toBeNull();
    expect(outer!.querySelector('[data-testid="outer-btn"]')).not.toBeNull();
    // The slot is a sibling of the panel, not a child of it.
    expect(container.querySelector('.modal-content [data-testid="outer-btn"]')).toBeNull();
  });

  test('does not render the wrapper without outerContent (backward-compatible DOM)', () => {
    const { container } = render(
      <Modal>
        <div>content</div>
      </Modal>,
    );

    expect(container.querySelector('.modal-content-wrapper')).toBeNull();
    expect(container.querySelector('.modal-outer-content')).toBeNull();
    expect(container.querySelector('.rc-modal > .modal-content')).not.toBeNull();
  });

  test('clicking outer content does not trigger outside-click close', () => {
    const onClose = vi.fn();
    render(
      <Modal onClose={onClose} testId="overlay" outerContent={<button data-testid="outer-btn">nav</button>}>
        <div>content</div>
      </Modal>,
    );

    fireEvent.click(appScreen.getByTestId('outer-btn'));
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(appScreen.getByTestId('overlay'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
