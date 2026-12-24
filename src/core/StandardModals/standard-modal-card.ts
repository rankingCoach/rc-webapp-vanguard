import './StandardModal.scss';

import { deviceService } from '@services/device.service';

export const standardModalMaxWidth = 'var(--vgk-standard-modal-max-width, min(480px, calc(100vw - 32px)))';

/** Confirm and accept dialogs are a centred card at every width, in every look. */
export const useStandardModalCard = () => ({
  fullscreen: false,
  modalPosition: deviceService.isMobile() ? ('center' as const) : undefined,
  maxWidth: standardModalMaxWidth,
});
