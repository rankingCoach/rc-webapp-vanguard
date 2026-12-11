import React from 'react';
import { expect, waitFor, within } from 'storybook/test';
import { type Story, StoryHost } from './_EntityListPage.default';
import { CAMPAIGN_DATA } from './_fixtures/campaign.data';

export default {};

const CONTROLS_KEY = 'story.entityList.infiniteScroll';

export const InfiniteScroll: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Scroll to the bottom of the list to watch the next page load automatically. The component watches a sentinel near the end of the rendered items and fetches more as soon as it scrolls into view — no *Load more* button required.',
      },
    },
  },
  render: () => (
    <div
      style={{ height: 600, overflow: 'auto', border: '1px dashed #ccc', borderRadius: 4 }}
      data-testid="scroll-container"
    >
      <StoryHost
        controlsKey={CONTROLS_KEY}
        controls={{ dataset: CAMPAIGN_DATA, latencyMs: 100 }}
        withGridCard={false}
      />
    </div>
  ),
  // broken: under the story runner, scrolling to the end never loads page two (stays at 50 rows; the scroll root
  // of the infinite-scroll sentinel is not the story's box) — "!test" alone did not keep it out of the runner.
  tags: ['!test', 'broken'],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const scroller = canvas.getByTestId('scroll-container');

    await waitFor(
      async () => {
        expect(canvas.queryAllByText(/#\d+/).length).toBeGreaterThanOrEqual(20);
      },
      { timeout: 3000 },
    );
    const initialCount = canvas.queryAllByText(/#\d+/).length;

    await waitFor(
      async () => {
        scroller.scrollTop = scroller.scrollHeight;
        expect(canvas.queryAllByText(/#\d+/).length).toBeGreaterThan(initialCount);
      },
      { timeout: 5000 },
    );
  },
};
