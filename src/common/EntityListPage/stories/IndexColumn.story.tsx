import React from 'react';
import { expect, waitFor, within } from 'storybook/test';
import { type Story, StoryHost, waitForRows } from './_EntityListPage.default';
import { CAMPAIGN_DATA } from './_fixtures/campaign.data';

export default {};

const CONTROLS_KEY = 'story.entityList.indexColumn';

export const IndexColumn: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Set `tableLayout.showIndexColumn: true` to prepend a narrow `#` column that auto-numbers the visible rows. Handy when users need to refer to a row by position (e.g. *"check row 3"*) rather than by ID.',
      },
    },
  },
  render: () => (
    <StoryHost
      controlsKey={CONTROLS_KEY}
      controls={{ dataset: CAMPAIGN_DATA, latencyMs: 0 }}
      configOverrides={{ tableLayout: { showIndexColumn: true } }}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitForRows(canvas, 5);

    await waitFor(
      async () => {
        const headerHash = canvas.queryAllByText('#').length;
        expect(headerHash).toBeGreaterThan(0);
        expect(canvas.queryAllByText('1').length).toBeGreaterThan(0);
      },
      { timeout: 2500 },
    );
  },
};
