import type { Decorator } from '@storybook/react';
import { VanguardEnvironmentProvider } from '@vanguard/VanguardEnvironment/VanguardEnvironment';

export const withReplyPermission: Decorator = (Story) => (
  <VanguardEnvironmentProvider
    value={{
      rights: { manageReputation: true },
      features: (key) => key === 'REPUTATION.REVIEWS.REPLY' || key === 'REPUTATION.REVIEWS.YEXT.REPLY',
    }}
  >
    <Story />
  </VanguardEnvironmentProvider>
);
