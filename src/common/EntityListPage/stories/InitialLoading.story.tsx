import React from 'react';
import { type Story, StoryHost } from './_EntityListPage.default';
import { CAMPAIGN_DATA } from './_fixtures/campaign.data';

export default {};
const CONTROLS_KEY = 'story.entityList.initialLoading';

export const InitialLoading: Story = {
  render: () => <StoryHost controlsKey={CONTROLS_KEY} controls={{ dataset: CAMPAIGN_DATA, latencyMs: 99_999 }} />,
  tags: ['!test'],
  parameters: {
    docs: {
      description: {
        story: 'Latency is set so the fetch never settles, freezing the skeleton state for visual inspection.',
      },
    },
  },
};
