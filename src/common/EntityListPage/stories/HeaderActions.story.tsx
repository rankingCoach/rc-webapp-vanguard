import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { IconNames } from '@vanguard/Icon/IconNames';
import React from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';
import { type Story, StoryHost } from './_EntityListPage.default';
import { CAMPAIGN_DATA } from './_fixtures/campaign.data';

export default {};

const CONTROLS_KEY = 'story.entityList.headerActions';

const onCreate = fn();

export const HeaderActions: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Use the `headerActions` prop for page-level buttons in the top-right of the header — most commonly a *Create new* primary action. The slot accepts any node, so you can also drop in menus, badges, or grouped buttons.',
      },
    },
  },
  render: () => (
    <StoryHost
      controlsKey={CONTROLS_KEY}
      controls={{ dataset: CAMPAIGN_DATA, latencyMs: 0 }}
      pageProps={{
        headerActions: (
          <Button
            size={ButtonSizes.extraLarge}
            type={ButtonTypes.primary}
            icon={IconNames.add}
            iconPosition="left"
            onClick={onCreate}
          >
            Create campaign
          </Button>
        ),
      }}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const button = await canvas.findByRole('button', { name: /create campaign/i }, { timeout: 2500 });
    await userEvent.click(button);
    await expect(onCreate).toHaveBeenCalled();
  },
};
