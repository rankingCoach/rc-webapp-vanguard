import React from 'react';
import { type Story, StoryHost } from './_EntityListPage.default';
import { CAMPAIGN_DATA } from './_fixtures/campaign.data';

export default {};

const CONTROLS_KEY = 'story.entityList.disablePageSection';

export const DisablePageSection: Story = {
  parameters: {
    docs: {
      description: {
        story:
          "Pass `disablePageSection` to skip the default `PageSection` wrapper. Use this when embedding the list inside an existing screen (a tab, a drawer, a split pane) where you don't want a second header/card chrome around it.",
      },
    },
  },
  render: () => (
    <div style={{ padding: 24, background: '#f7f7f9' }}>
      <h2 style={{ marginTop: 0 }}>Embedded list (no PageSection chrome)</h2>
      <StoryHost
        controlsKey={CONTROLS_KEY}
        controls={{ dataset: CAMPAIGN_DATA, latencyMs: 0 }}
        pageProps={{ disablePageSection: true, title: '' }}
      />
    </div>
  ),
  tags: ['!test'],
};
