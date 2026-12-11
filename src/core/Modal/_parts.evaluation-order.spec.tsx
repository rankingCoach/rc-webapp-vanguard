import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The statics live in Modal.parts.tsx / ToggleButtonGroup.parts.tsx (plan §41.7), assigned onto the component object.
 * Internal code imports Modal.tsx / ToggleButtonGroup.tsx directly; this pins that loading such a consumer FIRST and the
 * public barrel second still hands out one object with the statics (fresh module registry per test).
 */
beforeEach(() => vi.resetModules());

describe('compound parts: evaluation order', () => {
  it('Modal: an internal consumer (AcceptModal) first, then the barrel', async () => {
    await import('../StandardModals/AcceptModal/AcceptModal');
    const { Modal: bare } = await import('./Modal');
    const { Modal, ModalHeader, ModalBody, ModalFooter } = await import('./index');
    expect(Modal).toBe(bare);
    expect([Modal.Root, Modal.Header, Modal.Body, Modal.Footer]).toEqual([Modal, ModalHeader, ModalBody, ModalFooter]);
  });

  it('Modal: Modal.tsx alone carries no statics until the parts module is loaded', async () => {
    const { Modal: bare } = await import('./Modal');
    expect(Object.keys(bare)).toEqual([]);
    await import('./Modal.parts');
    expect(Object.keys(bare).sort()).toEqual(['Body', 'Footer', 'Header', 'Root']);
  });

  it('ToggleButtonGroup: the component module first, then the barrel', async () => {
    const { ToggleButtonGroup: bare } = await import('../ToggleButtonGroup/ToggleButtonGroup');
    const { ToggleButtonGroup } = await import('../ToggleButtonGroup');
    const { ToggleButton } = await import('../ToggleButton/ToggleButton');
    expect(ToggleButtonGroup).toBe(bare);
    expect([ToggleButtonGroup.Root, ToggleButtonGroup.Item]).toEqual([ToggleButtonGroup, ToggleButton]);
  });
});
