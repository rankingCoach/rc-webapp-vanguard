import './StandardModal.scss';

import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
import { deviceService } from '@services/device.service';

export const standardModalMaxWidth = 'var(--vgk-standard-modal-max-width, 100vw)';

export const useStandardModalCard = () => {
  const designLanguage = useHasDesignLanguageAttribute();
  if (!designLanguage) return undefined;

  return {
    fullscreen: false,
    modalPosition: deviceService.isMobile() ? 'center' as const : undefined,
    maxWidth: standardModalMaxWidth,
  };
};
