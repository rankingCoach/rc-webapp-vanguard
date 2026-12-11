import { Modal as ModalComponent } from './Modal';
import { ModalBody } from './ModalBody/ModalBody';
import { ModalFooter } from './ModalFooter/ModalFooter';
import { ModalHeader } from './Modalheader/ModalHeader';

export type ModalParts = {
  Root: typeof ModalComponent;
  Header: typeof ModalHeader;
  Body: typeof ModalBody;
  Footer: typeof ModalFooter;
};

/**
 * `Modal` with its compound parts (plan §41.7), aliases only: `Modal.Root` is Modal itself, `.Header` / `.Body` /
 * `.Footer` are ModalHeader / ModalBody / ModalFooter. No Backdrop part: Modal renders no backdrop element of its own.
 * In its own module so Modal.tsx gains no import (an import there reorders vanguard.css); the type is spelled out so
 * the declaration emit can name it.
 */
export const Modal: typeof ModalComponent & ModalParts = Object.assign(ModalComponent, {
  Root: ModalComponent,
  Header: ModalHeader,
  Body: ModalBody,
  Footer: ModalFooter,
});
