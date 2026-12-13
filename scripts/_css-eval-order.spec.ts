import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ENTRIES, orderDiff, stylesheetOrder } from './css-eval-order.mjs';

/**
 * scripts/css-eval-order.mjs is a pre-build signal for the CSS-order gate (the build gate stays the authority). The
 * positive control replays 865c51df's defect on today's source: Modal.tsx importing ModalBody/ModalFooter/ModalHeader
 * moved .modal-header / .modal-footer rules in both bundles (check-css-order red on the build). The negative controls:
 * no change, and the accepted fix shape (a separate parts module re-exported by the barrel) keep the order.
 */
const ROOT = path.resolve(__dirname, '..');
const read = (file: string) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const MODAL = 'src/core/Modal/Modal.tsx';
const ANCHOR = "import { ModalLifecycleContext } from './ModalLifecycleContext';\n";

const withEdge = () => {
  const source = read(MODAL);
  expect(source).toContain(ANCHOR);
  return {
    [MODAL]: source.replace(
      ANCHOR,
      "import { ModalBody } from './ModalBody/ModalBody';\nimport { ModalFooter } from './ModalFooter/ModalFooter';\nimport { ModalHeader } from './Modalheader/ModalHeader';\n" +
        ANCHOR,
    ),
  };
};

describe('css-eval-order', () => {
  const today = Object.fromEntries(ENTRIES.map((entry) => [entry, stylesheetOrder(entry)]));

  it('resolves every stylesheet and module import of both entries', () => {
    for (const entry of ENTRIES) {
      expect(today[entry].unresolved, entry).toEqual([]);
      expect(today[entry].order.length, entry).toBeGreaterThan(50);
      expect(today[entry].order, entry).toContain('src/core/Modal/Modalheader/ModalHeader.scss');
    }
  });

  it('keeps the root spacing tokens before the retained WordPress utility selectors and Text after them', () => {
    const { order } = today['src/index-wordpress.ts'];
    const root = order.indexOf('src/styles/root-styles.scss');
    const utilities = order.indexOf('src/wordpress/VanguardStyle.scss');
    const text = order.indexOf('src/core/Text/Text.scss');
    expect(root).toBe(0);
    expect(utilities).toBeGreaterThan(root);
    expect(text).toBeGreaterThan(utilities);
  });

  it('positive control: the 865c51df import edge moves the modal stylesheets in both entries', () => {
    for (const entry of ENTRIES) {
      const diff = orderDiff(today[entry].order, stylesheetOrder(entry, withEdge()).order);
      expect(diff.added, entry).toEqual([]);
      expect(diff.removed, entry).toEqual([]);
      expect(diff.moved, entry).toContain('src/core/Modal/ModalFooter/ModalFooter.scss');
      expect(diff.moved, entry).toContain('src/core/Modal/Modalheader/ModalHeader.scss');
    }
  });

  it('negative controls: an unchanged overlay and a separate parts module keep the order', () => {
    const barrel = 'src/core/Modal/index.ts';
    const parts = {
      [MODAL]: read(MODAL),
      'src/core/Modal/css-eval-order-probe.tsx':
        "import { Modal } from './Modal';\nimport { ModalBody } from './ModalBody/ModalBody';\nimport { ModalFooter } from './ModalFooter/ModalFooter';\nimport { ModalHeader } from './Modalheader/ModalHeader';\nexport const Probe = [Modal, ModalBody, ModalFooter, ModalHeader];\n",
      [barrel]: `${read(barrel)}export { Probe } from './css-eval-order-probe';\n`,
    };
    for (const entry of ENTRIES) {
      expect(stylesheetOrder(entry, { [MODAL]: read(MODAL) }).order, entry).toEqual(today[entry].order);
      expect(stylesheetOrder(entry, parts).order, entry).toEqual(today[entry].order);
    }
  });

  it('an overlay can remove a file (null)', () => {
    const probe = 'src/core/Modal/css-eval-order-probe.tsx';
    expect(() =>
      stylesheetOrder('src/index.ts', { [probe]: null, 'src/core/Modal/index.ts': `export { X } from './css-eval-order-probe';\n` }),
    ).not.toThrow();
    expect(
      stylesheetOrder('src/index.ts', { [probe]: null, 'src/core/Modal/index.ts': `export { X } from './css-eval-order-probe';\n` })
        .unresolved,
    ).toContain('./css-eval-order-probe in src/core/Modal/index.ts');
  });
});
