import React from 'react';
import { expect, waitFor, within } from 'storybook/test';
import { type Story, StoryHost } from './_EntityListPage.default';
import { CAMPAIGN_DATA } from './_fixtures/campaign.data';

export default {};
const CONTROLS_KEY = 'story.entityList.default';

export const Default: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'The baseline page — header, toolbar, sortable table, infinite scroll, and a card view toggle, all running against a mocked campaign dataset. Use this story to get a feel for the default look and feel before exploring the more specific states.',
      },
    },
  },
  render: () => <StoryHost controlsKey={CONTROLS_KEY} controls={{ dataset: CAMPAIGN_DATA, latencyMs: 0 }} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.findByText('Marketing Campaigns')).resolves.toBeInTheDocument();
    await waitFor(
      () => {
        expect(canvas.queryAllByText(/#\d+/).length).toBeGreaterThan(0);
      },
      { timeout: 2500 },
    );
  },
};
