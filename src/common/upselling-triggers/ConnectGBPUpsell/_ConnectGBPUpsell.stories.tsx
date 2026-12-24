import { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { expectClassicPaint } from '@test-utils/storybook-preset-styles';
import React from 'react';
import { expect, within } from 'storybook/test';
import { ConnectGBPUpsell } from './ConnectGBPUpsell';

export default {
  ...SbDecorator({
    title: 'BuildingBlocks/upselling-triggers/ConnectGBPUpsell',
    component: ConnectGBPUpsell,
  }),
};

type Story = StoryObj<typeof ConnectGBPUpsell>;

export const Default: Story = {
  render: () => <ConnectGBPUpsell onConnect={() => undefined} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByTestId('PageSectionRecommended_Badge')).toHaveTextContent('Needs your attention');
    await expectClassicPaint(canvas.getByTestId('PageSectionRecommended'), 'offer');
  },
};
