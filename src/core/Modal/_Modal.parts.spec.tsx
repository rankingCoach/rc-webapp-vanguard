import { render } from '@testing-library/react';
import React from 'react';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { Modal, ModalBody, ModalFooter, ModalHeader, type ModalProps } from './index';
import { Modal as ModalComponent } from './Modal';

/**
 * Modal compound parts (plan §41.7, alias-only): the statics ARE today's components, so the monolith and every
 * existing call site are untouched. No Backdrop part: Modal renders no backdrop element of its own (the dim is
 * ModalRoot's `.modalRoot`, service-managed), and a new one would add DOM.
 */
describe('Modal parts', () => {
  it('are the existing components', () => {
    expect(Modal).toBe(ModalComponent); // one object: internal importers of Modal.tsx get it too
    expect(Modal.Root).toBe(Modal);
    expect(Modal.Header).toBe(ModalHeader);
    expect(Modal.Body).toBe(ModalBody);
    expect(Modal.Footer).toBe(ModalFooter);
    expect(Object.keys(Modal).sort()).toEqual(['Body', 'Footer', 'Header', 'Root']);
  });

  it('leave the props of Modal unchanged', () => {
    expectTypeOf<React.ComponentProps<typeof Modal>>().toEqualTypeOf<ModalProps>();
    expectTypeOf<React.ComponentProps<typeof Modal.Root>>().toEqualTypeOf<ModalProps>();
    expectTypeOf<React.ComponentProps<typeof Modal.Header>>().toEqualTypeOf<React.ComponentProps<typeof ModalHeader>>();
    expectTypeOf<React.ComponentProps<typeof Modal.Body>>().toEqualTypeOf<React.ComponentProps<typeof ModalBody>>();
    expectTypeOf<React.ComponentProps<typeof Modal.Footer>>().toEqualTypeOf<React.ComponentProps<typeof ModalFooter>>();
  });

  const shapes: { name: string; props: ModalProps }[] = [
    { name: 'default', props: {} },
    {
      name: 'closable, sized',
      props: { onClose: () => undefined, fullscreen: false, width: '480px', maxWidth: '640px' },
    },
    { name: 'immersive with outer content', props: { backdrop: 'immersive', fullscreen: false, outerContent: 'nav' } },
  ];

  const dialogHtml = ({ container, getByRole }: ReturnType<typeof render>) => {
    const title = getByRole('heading', { name: 'Title' });
    expect(title.id).not.toBe('');
    expect(getByRole('dialog', { name: 'Title' })).toHaveAttribute('aria-labelledby', title.id);
    return container.innerHTML.replaceAll(title.id, 'MODAL_TITLE_ID');
  };

  it.each(shapes)('render the same markup as today’s exports ($name)', ({ props }) => {
    const composed = render(
      <Modal.Root {...props}>
        <Modal.Header title="Title" />
        <Modal.Body>{'Body'}</Modal.Body>
        <Modal.Footer
          positive={{ text: 'Ok', cta: () => undefined }}
          negative={{ text: 'Cancel', cta: () => undefined }}
        />
      </Modal.Root>,
    );
    const composedHtml = dialogHtml(composed);
    composed.unmount();
    const today = render(
      <Modal {...props}>
        <ModalHeader title="Title" />
        <ModalBody>{'Body'}</ModalBody>
        <ModalFooter
          positive={{ text: 'Ok', cta: () => undefined }}
          negative={{ text: 'Cancel', cta: () => undefined }}
        />
      </Modal>,
    );
    expect(composedHtml).toBe(dialogHtml(today));
    expect(composedHtml).toContain('data-slot="modal-header"');
    expect(composedHtml).toContain('data-slot="modal-footer"');
  });
});
