/**
 * GATED consumer fixture, default entry: the alias-only compound parts (plan §41.7). `Modal.Root/.Header/.Body/.Footer`
 * and `ToggleButtonGroup.Root/.Item` are today's components as static members, so `Modal` and `ToggleButtonGroup`
 * keep their exact props (ComponentProps unchanged) and keep working when consumers wrap them (memo, re-export, a
 * forwarding component); the parts type-check as UI SDK-style composition.
 */
import { Modal, ModalBody, ModalFooter, ModalHeader, type ModalProps } from '@rankingcoach/vanguard/Modal';
import { ToggleButton } from '@rankingcoach/vanguard/ToggleButton';
import { ToggleButtonGroup } from '@rankingcoach/vanguard/ToggleButtonGroup';
import React, { memo } from 'react';
import type { Equal, Expect } from './_helpers';

export { Modal as ReexportedModal } from '@rankingcoach/vanguard/Modal';
export { ToggleButtonGroup as ReexportedToggleButtonGroup } from '@rankingcoach/vanguard/ToggleButtonGroup';

type GroupProps = React.ComponentProps<typeof ToggleButtonGroup>;

const MemoModal = memo(Modal);
const ForwardingModal = (props: ModalProps) => <Modal {...props} />;
const MemoGroup = memo(ToggleButtonGroup);
const ForwardingGroup = (props: GroupProps) => <ToggleButtonGroup {...props} />;

export type AliasPartsChecks = [
  Expect<Equal<React.ComponentProps<typeof Modal>, ModalProps>>,
  Expect<Equal<React.ComponentProps<typeof MemoModal>, ModalProps>>,
  Expect<Equal<typeof Modal.Header, typeof ModalHeader>>,
  Expect<Equal<typeof Modal.Body, typeof ModalBody>>,
  Expect<Equal<typeof Modal.Footer, typeof ModalFooter>>,
  Expect<Equal<React.ComponentProps<typeof Modal.Root>, ModalProps>>,
  Expect<Equal<React.ComponentProps<typeof MemoGroup>, GroupProps>>,
  Expect<Equal<React.ComponentProps<typeof ToggleButtonGroup.Root>, GroupProps>>,
  Expect<Equal<typeof ToggleButtonGroup.Item, typeof ToggleButton>>,
];

export const AliasPartsUsage = () => (
  <>
    <MemoModal onClose={() => undefined}>{'x'}</MemoModal>
    <ForwardingModal backdrop="immersive" />
    <Modal.Root onClose={() => undefined} fullscreen={false}>
      <Modal.Header title="Title" />
      <Modal.Body>{'Body'}</Modal.Body>
      <Modal.Footer positive={{ text: 'Ok', cta: () => undefined }} />
    </Modal.Root>
    {/* @ts-expect-error [Modal.Root.backdrop] 'dimmed' | 'immersive' only */}
    <Modal.Root backdrop="blurred" />
    <MemoGroup value="a" exclusive onValueChange={() => undefined} />
    <ForwardingGroup value={['a']} />
    <ToggleButtonGroup.Root value="a" exclusive onValueChange={() => undefined} aria-label="g">
      <ToggleButtonGroup.Item value="a">{'A'}</ToggleButtonGroup.Item>
    </ToggleButtonGroup.Root>
  </>
);
