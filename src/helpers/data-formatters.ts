import { formatLegacy } from '@helpers/_internal/legacy-date';

export const dateFormatter = new Intl.DateTimeFormat(navigator.language);
export const currencyFormatter = new Intl.NumberFormat(navigator.language, {
  style: 'currency',
  currency: 'eur',
});

export const secondsToTimeDuration = (seconds?: number) => {
  if (!seconds) {
    return '0:00';
  }

  if (seconds < 3600) {
    return formatLegacy(new Date(seconds * 1000), 'm:ss', true);
  }

  return formatLegacy(new Date(seconds * 1000), 'H:mm:ss', true);
};
