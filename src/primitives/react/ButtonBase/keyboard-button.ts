import type { FocusEvent, KeyboardEvent } from 'react';

const pendingSpace = new WeakSet<HTMLElement>();

const isOwnKey = (event: KeyboardEvent<HTMLElement>) =>
  event.target === event.currentTarget && !event.defaultPrevented;

/** Use on non-native buttons so activation follows the same click path as pointer input. */
export const keyboardButton = {
  onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (!isOwnKey(event) || (event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault();
    if (event.repeat) return;
    if (event.key === ' ') pendingSpace.add(event.currentTarget);
    else event.currentTarget.click();
  },
  onKeyUp(event: KeyboardEvent<HTMLElement>) {
    if (!isOwnKey(event) || event.key !== ' ') return;
    event.preventDefault();
    if (pendingSpace.delete(event.currentTarget)) event.currentTarget.click();
  },
  onBlur(event: FocusEvent<HTMLElement>) {
    pendingSpace.delete(event.currentTarget);
  },
};
