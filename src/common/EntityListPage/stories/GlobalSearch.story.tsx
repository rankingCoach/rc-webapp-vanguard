import React from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { type Story, StoryHost, waitForRowAbsent, waitForRows } from './_EntityListPage.default';
import { CAMPAIGN_DATA } from './_fixtures/campaign.data';

export default {};

const CONTROLS_KEY = 'story.entityList.globalSearch';

export const GlobalSearch: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Type into the search box in the toolbar — it searches across every field listed in `config.searchFields` (here: name and description). Input is debounced, so the query only fires after typing pauses.',
      },
    },
  },
  render: () => <StoryHost controlsKey={CONTROLS_KEY} controls={{ dataset: CAMPAIGN_DATA, latencyMs: 0 }} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitForRows(canvas, 5);

    const search = canvas.getByPlaceholderText(/Search marketing campaigns/i);
    await userEvent.type(search, 'Black Friday', { delay: 10 });

    await waitFor(
      async () => {
        const matches = canvas.queryAllByText(/Black Friday/i);
        expect(matches.length).toBeGreaterThan(0);
      },
      { timeout: 2500 },
    );

    await waitForRowAbsent(canvas, /^Summer .*#\d+$/);

    await userEvent.clear(search);
    await waitForRows(canvas, 5, 2500);
  },
};
