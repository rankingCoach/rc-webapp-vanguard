import type { MarketingCampaign } from './campaign.types';

export type ErrorMode = 'off' | 'first-page' | 'all-pages' | 'next-page-only' | 'first-fetch-then-recover';

export interface MockQueryControls {
  latencyMs: number;
  dataset: MarketingCampaign[];
  errorMode: ErrorMode;
  callCount: number;
}

const defaults = (): MockQueryControls => ({
  latencyMs: 0,
  dataset: [],
  errorMode: 'off',
  callCount: 0,
});

const store = new Map<string, MockQueryControls>();

export const getMockQueryControls = (key: string): MockQueryControls => {
  if (!store.has(key)) store.set(key, defaults());
  return store.get(key)!;
};

export const setMockQueryControls = (key: string, patch: Partial<MockQueryControls>): void => {
  store.set(key, { ...getMockQueryControls(key), ...patch });
};

export const resetMockQueryControls = (key?: string): void => {
  if (key) store.delete(key);
  else store.clear();
};
