import React from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { type Story, StoryHost, waitForRows } from './_EntityListPage.default';
import { CAMPAIGN_DATA } from './_fixtures/campaign.data';

export default {};

const CONTROLS_KEY = 'story.entityList.columnSort';

export const ColumnSort: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'In table mode, columns marked `sortable: true` become clickable. Clicking cycles ascending → descending → off, with the active direction reflected in the header for screen readers. In grid mode the same options surface via the sort dropdown in the toolbar.',
      },
    },
  },
  render: () => <StoryHost controlsKey={CONTROLS_KEY} controls={{ dataset: CAMPAIGN_DATA, latencyMs: 0 }} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitForRows(canvas, 5);

    const budgetHeader = canvas.getByRole('button', { name: /budget/i });
    await userEvent.click(budgetHeader);
    await userEvent.click(budgetHeader);

    await waitFor(
      async () => {
        const sortedHeader = budgetHeader.closest('[aria-sort]');
        expect(sortedHeader?.getAttribute('aria-sort')).toBe('descending');
      },
      { timeout: 2500 },
    );
  },
};
