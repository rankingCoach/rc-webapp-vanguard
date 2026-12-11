import { StoryObj } from '@storybook/react';
import { disableControls, SbDecorator } from '@test-utils/get-storybook-decorator';
import React from 'react';
import { CampaignUpsellingTrigger } from './CampaignUpsellingTrigger';

const JumpPageBackground = (props: { children: React.ReactNode }) => {
  const bg =
    'linear-gradient(135deg, #fff 0%, #fffaf7 10%, #fff3ea 20%, #f5f3f0 33%, #ddf3ff 66%, #d0f1c9 100%) center center fixed';
  return (
    <div style={{ width: '100%', background: bg, display: 'flex', justifyContent: 'center', padding: '100px' }}>
      <div style={{ width: '100%' }}>{props.children}</div>
    </div>
  );
};

export default {
  ...SbDecorator({
    title: 'BuildingBlocks/CampaignUpsellingTrigger',
    component: CampaignUpsellingTrigger,
    extra: {
      ...disableControls(['']),
    },
  }),
  decorators: [
    (Story: React.ComponentType) => (
      <JumpPageBackground>
        <Story />
      </JumpPageBackground>
    ),
  ],
};

type Story = StoryObj<typeof CampaignUpsellingTrigger>;

const upgrade = { available: true, productName: 'rankingCoach 360', upgradeLink: '#upgrade' };

export const Panel: Story = { args: { upgrade } };

export const Cards: Story = { args: { upgrade, layout: 'cards' } };

/** No upgrade available: renders nothing. */
export const NoUpgrade: Story = { args: { upgrade: { available: false } } };
