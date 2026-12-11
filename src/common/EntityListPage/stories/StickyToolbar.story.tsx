import React from 'react';
import { type Story, StoryHost } from './_EntityListPage.default';
import { CAMPAIGN_DATA } from './_fixtures/campaign.data';

export default {};

const CONTROLS_KEY = 'story.entityList.stickyToolbar';

export const StickyToolbar: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Pass `stickyToolbar` to pin the toolbar (search, filters, sort, view toggle) to the top while the list scrolls under it. The page has to put the list inside a scroll container of its own — the bar pins to that, and in plain page flow there is nothing for it to pin against. Pair it with `tableLayout.noMaxHeight` so the table does not open a second scrollbar inside the first. Scroll the dashed box to watch the bar stay while the rows travel under it.',
      },
    },
  },
  render: () => (
    <div style={{ height: 600, overflow: 'auto', border: '1px dashed #ccc', borderRadius: 4 }}>
      <StoryHost
        controlsKey={CONTROLS_KEY}
        controls={{ dataset: CAMPAIGN_DATA, latencyMs: 0 }}
        configOverrides={{ tableLayout: { noMaxHeight: true } }}
        pageProps={{ stickyToolbar: true }}
        withGridCard={false}
      />
    </div>
  ),
  tags: ['!test'],
};
