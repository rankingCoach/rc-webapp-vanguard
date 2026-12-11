import React from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { type Story, StoryHost, waitForRows } from './_EntityListPage.default';
import { CAMPAIGN_DATA } from './_fixtures/campaign.data';

export default {};

const CONTROLS_KEY = 'story.entityList.columnSearch';

export const ColumnSearch: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Each column marked `searchable: true` gets its own input in the sticky search row under the table header. Per-column filters combine with each other (AND) and with the global search. The *Clear all* button wipes every filter at once.',
      },
    },
  },
  render: () => <StoryHost controlsKey={CONTROLS_KEY} controls={{ dataset: CAMPAIGN_DATA, latencyMs: 0 }} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitForRows(canvas, 5);

    const channelInput = canvas.getByPlaceholderText(/Filter channel/i) as HTMLInputElement;
    await userEvent.type(channelInput, 'facebook', { delay: 10 });

    await waitFor(
      async () => {
        const facebookMatches = canvas.queryAllByText(/^facebook$/i);
        expect(facebookMatches.length).toBeGreaterThan(0);
      },
      { timeout: 2500 },
    );

    const clearAll = await canvas.findByRole('button', { name: /clear all/i });
    await userEvent.click(clearAll);

    await waitFor(async () => {
      expect(channelInput.value).toBe('');
    });
  },
};
