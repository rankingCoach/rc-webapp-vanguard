import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import React, { useState } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { type Story, StoryHost } from './_EntityListPage.default';
import { CAMPAIGN_DATA } from './_fixtures/campaign.data';

export default {};
const BASE_KEY = 'story.entityList.refetching';

const RefetchHost = () => {
  const [tick, setTick] = useState(0);
  return (
    <div>
      <div style={{ marginBottom: 12 }}>
        <Button size={ButtonSizes.extraLarge} type={ButtonTypes.primary} onClick={() => setTick((t) => t + 1)}>
          Force refetch
        </Button>
      </div>
      <StoryHost key={tick} controlsKey={`${BASE_KEY}.${tick}`} controls={{ dataset: CAMPAIGN_DATA, latencyMs: 600 }} />
    </div>
  );
};

export const Refetching: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Click *Force refetch* to remount the list and watch the page reload from scratch. Useful for seeing how the component transitions back through the loading state when data is invalidated.',
      },
    },
  },
  render: () => <RefetchHost />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(
      async () => {
        expect(canvas.queryAllByText(/#\d+/).length).toBeGreaterThan(0);
      },
      { timeout: 3000 },
    );

    const button = canvas.getByRole('button', { name: /force refetch/i });
    await userEvent.click(button);

    await waitFor(
      async () => {
        expect(canvas.queryAllByText(/#\d+/).length).toBeGreaterThan(0);
      },
      { timeout: 3000 },
    );
  },
};
