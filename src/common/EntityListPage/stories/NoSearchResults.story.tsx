import { expectClassicPaint } from '@test-utils/storybook-preset-styles';
import React from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { type Story, StoryHost, waitForRows } from './_EntityListPage.default';
import { CAMPAIGN_DATA } from './_fixtures/campaign.data';

export default {};
const CONTROLS_KEY = 'story.entityList.noResults';

export const NoSearchResults: Story = {
  parameters: {
    docs: {
      description: {
        story:
          "Typing a query that matches nothing shows the *no results* state (distinct from the *no items* empty state). The toolbar's *Clear search* button restores the full list.",
      },
    },
  },
  render: () => <StoryHost controlsKey={CONTROLS_KEY} controls={{ dataset: CAMPAIGN_DATA, latencyMs: 0 }} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitForRows(canvas, 1);

    const search = canvas.getByPlaceholderText(/Search marketing campaigns/i);
    await userEvent.type(search, 'xyznevermatches', { delay: 10 });

    await waitFor(
      async () => {
        expect(canvas.getByText(/no campaigns match your search/i)).toBeInTheDocument();
      },
      { timeout: 2500 },
    );

    await expectClassicPaint(canvas.getByTestId('entity-list-no-results'), 'no results');
    const clearButton = canvas.getByRole('button', { name: /clear search/i });
    await userEvent.click(clearButton);

    await waitForRows(canvas, 1, 2500);
  },
};
