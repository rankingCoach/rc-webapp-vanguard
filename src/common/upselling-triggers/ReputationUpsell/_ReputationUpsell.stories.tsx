import { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { expectClassicPaint } from '@test-utils/storybook-preset-styles';
import React from 'react';
import { expect, within } from 'storybook/test';
import { ReputationUpsell } from './ReputationUpsell';

export default {
  ...SbDecorator({
    title: 'BuildingBlocks/upselling-triggers/ReputationUpsell',
    component: ReputationUpsell,
  }),
};

type Story = StoryObj<typeof ReputationUpsell>;

/** The white card, with nothing behind its round corners. */
export const Panel: Story = {
  render: () => <ReputationUpsell onUpgrade={() => undefined} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByText('Get even more insights into your reputation!')).toBeInTheDocument();
    await expect(canvasElement.querySelector('[data-slot="frosted-glass"]')).toBeNull();
    await expectClassicPaint(canvas.getByTestId('PageSectionRecommended'), 'offer');
  },
};

/** The cards layout: its own SurfaceCard. */
export const Cards: Story = {
  render: () => <ReputationUpsell layout={'cards'} onUpgrade={() => undefined} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByTestId('ReputationUpsell_Card')).toBeInTheDocument();
    await expect(canvas.getByTestId('PageSectionRecommended_Badge')).toHaveTextContent('Recommended');
    await expectClassicPaint(canvas.getByTestId('PageSectionRecommended'), 'offer');
  },
};
