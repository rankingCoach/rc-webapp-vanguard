import React from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { type Story, StoryHost, waitForRows } from './_EntityListPage.default';
import { CAMPAIGN_DATA } from './_fixtures/campaign.data';

export default {};

const CONTROLS_KEY = 'story.entityList.viewToggle';

export const ViewToggle: Story = {
  parameters: {
    docs: {
      description: {
        story:
          "When you provide a `gridCard` component, the toolbar shows a table/grid toggle. The user's choice is remembered in localStorage per list (`config.id`), so each list keeps its own preferred view between sessions.",
      },
    },
  },
  render: () => <StoryHost controlsKey={CONTROLS_KEY} controls={{ dataset: CAMPAIGN_DATA, latencyMs: 0 }} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitForRows(canvas, 1);

    const gridToggle = canvas.getByRole('button', { name: /grid view/i });
    await userEvent.click(gridToggle);

    await waitFor(
      async () => {
        const cards = canvasElement.querySelectorAll('[data-campaign-card]');
        expect(cards.length).toBeGreaterThan(0);
      },
      { timeout: 2500 },
    );

    const tableToggle = canvas.getByRole('button', { name: /table view/i });
    await userEvent.click(tableToggle);

    await waitForRows(canvas, 1, 2500);
  },
};
