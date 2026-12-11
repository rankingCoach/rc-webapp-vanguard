import React from 'react';
import { expect, waitFor } from 'storybook/test';
import { type Story, StoryHost } from './_EntityListPage.default';
import { CAMPAIGN_DATA } from './_fixtures/campaign.data';

export default {};

const CONTROLS_KEY = 'story.entityList.withGridCard';

export const WithGridCard: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Starts the page in **grid mode** using `defaultDisplayMode: "grid"`. The cards are rendered by the `gridCard` component passed in the config — use this when a card layout reads better than a table on the first load (e.g. visual-heavy items).',
      },
    },
  },
  render: () => (
    <StoryHost
      controlsKey={CONTROLS_KEY}
      controls={{ dataset: CAMPAIGN_DATA, latencyMs: 0 }}
      configOverrides={{ defaultDisplayMode: 'grid' }}
    />
  ),
  play: async ({ canvasElement }) => {
    await waitFor(
      async () => {
        const cards = canvasElement.querySelectorAll('[data-campaign-card]');
        expect(cards.length).toBeGreaterThan(0);
      },
      { timeout: 2500 },
    );
  },
};
