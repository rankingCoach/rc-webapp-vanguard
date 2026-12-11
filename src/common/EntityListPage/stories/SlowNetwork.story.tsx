import React from 'react';
import { type Story, StoryHost } from './_EntityListPage.default';
import { CAMPAIGN_DATA } from './_fixtures/campaign.data';

export default {};
const CONTROLS_KEY = 'story.entityList.slowNetwork';

export const SlowNetwork: Story = {
  parameters: {
    docs: {
      description: {
        story:
          "Simulates a slow backend (1.5 s per page). Use this to see how skeletons, search debouncing, and the *loading more…* indicator behave when responses don't come back instantly.",
      },
    },
  },
  render: () => <StoryHost controlsKey={CONTROLS_KEY} controls={{ dataset: CAMPAIGN_DATA, latencyMs: 1500 }} />,
  tags: ['!test'],
};
