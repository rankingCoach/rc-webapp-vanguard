import { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { expectClassicPaint } from '@test-utils/storybook-preset-styles';
import React from 'react';
import { expect, within } from 'storybook/test';
import { AdsUpsell } from './AdsUpsell';

export default {
  ...SbDecorator({
    title: 'BuildingBlocks/upselling-triggers/AdsUpsell',
    component: AdsUpsell,
  }),
};

type Story = StoryObj<typeof AdsUpsell>;

export const Default: Story = {
  render: () => <AdsUpsell onStart={() => undefined} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByTestId('PageSectionRecommended_Badge')).toHaveTextContent('Recommended');
    await expectClassicPaint(canvas.getByTestId('PageSectionRecommended'), 'offer');
  },
};
