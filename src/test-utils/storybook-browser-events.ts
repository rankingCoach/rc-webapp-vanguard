import type { page as vitestPage, userEvent as vitestUserEvent } from 'vitest/browser';

const loadBrowser = () => import('vitest/browser');
type UserEvent = typeof vitestUserEvent;

// Resolve Browser Mode only when a play function needs trusted browser input.
export const userEvent = {
  click: async (...args: Parameters<UserEvent['click']>) => (await loadBrowser()).userEvent.click(...args),
  hover: async (...args: Parameters<UserEvent['hover']>) => (await loadBrowser()).userEvent.hover(...args),
  keyboard: async (...args: Parameters<UserEvent['keyboard']>) => (await loadBrowser()).userEvent.keyboard(...args),
  tab: async (...args: Parameters<UserEvent['tab']>) => (await loadBrowser()).userEvent.tab(...args),
  unhover: async (...args: Parameters<UserEvent['unhover']>) => (await loadBrowser()).userEvent.unhover(...args),
};

export const page = {
  viewport: async (...args: Parameters<typeof vitestPage.viewport>) => (await loadBrowser()).page.viewport(...args),
};
