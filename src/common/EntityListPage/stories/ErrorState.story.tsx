import { expectClassicPaint } from '@test-utils/storybook-preset-styles';
import React from 'react';
import { expect, within } from 'storybook/test';
import { type Story, StoryHost } from './_EntityListPage.default';
import { CAMPAIGN_DATA } from './_fixtures/campaign.data';

export default {};
const CONTROLS_KEY = 'story.entityList.error';

export const ErrorState: Story = {
  parameters: {
    docs: {
      description: {
        story:
          "Forces the mock query hook to fail on every page so you can see the built-in error state. No extra work is needed in the consuming page — the component renders the error block (with a 'Try again' button wired to refetch) automatically when the query reports an error.",
      },
    },
  },
  render: () => (
    <StoryHost controlsKey={CONTROLS_KEY} controls={{ dataset: CAMPAIGN_DATA, latencyMs: 0, errorMode: 'all-pages' }} />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const errorTitle = await canvas.findByText(/Something went wrong\. Please try again\./i, undefined, {
      timeout: 2500,
    });
    await expect(errorTitle).toBeInTheDocument();
    await expectClassicPaint(canvas.getByTestId('entity-list-error'), 'error state');
  },
};
