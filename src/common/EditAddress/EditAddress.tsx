import { EditModal } from '@vanguard/CustomModals/EditModal/EditModal';
import type { ModalResponse } from '@vanguard/Modal/ModalResponse';
import type { ReactNode } from 'react';

export interface EditAddressProps {
  mode?: 'form' | 'map';
  title: string;
  mapTitle: string;
  saveLabel?: string;
  testId?: string;
  savable: boolean;
  savingInProgress: boolean;
  requestGotError?: boolean;
  onSave: () => void;
  onCancel: () => void;
  onClose: (response?: ModalResponse<unknown>) => void;
  children: ReactNode;
}

export const EditAddress = ({
  mode = 'form', title, mapTitle, saveLabel, testId, savable, savingInProgress, requestGotError,
  onSave, onCancel, onClose, children,
}: EditAddressProps) => (
  <EditModal
    title={mode === 'map' ? mapTitle : title}
    width={mode === 'map' ? '864px' : '617px'}
    positiveBtnText={saveLabel}
    testId={testId}
    savable={savable}
    savingInProgress={savingInProgress}
    requestGotError={requestGotError}
    saveCallback={onSave}
    cancelCallback={onCancel}
    close={onClose}
    closeOnSave
    closeOnError={false}
  >
    {children}
  </EditModal>
);
