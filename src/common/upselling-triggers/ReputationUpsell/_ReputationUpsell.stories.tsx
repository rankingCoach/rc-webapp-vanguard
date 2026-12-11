import { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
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

/** Today's frosted panel. */
export const Panel: Story = {
  render: () => <ReputationUpsell onUpgrade={() => undefined} />,
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByText('Get even more insights into your reputation!'),
    ).toBeInTheDocument();
  },
};

/** The cards layout: its own SurfaceCard. */
export const Cards: Story = {
  render: () => <ReputationUpsell layout={'cards'} onUpgrade={() => undefined} />,
  play: async ({ canvasElement }) => {
    await expect(await within(canvasElement).findByTestId('ReputationUpsell_Card')).toBeInTheDocument();
  },
};

/** Cards under the design language: the accent pill. */
export const CardsDesignLanguage: Story = {
  beforeEach: () => {
    document.body.setAttribute('data-design-language', '');
    return () => document.body.removeAttribute('data-design-language');
  },
  render: () => <ReputationUpsell layout={'cards'} onUpgrade={() => undefined} />,
  play: async ({ canvasElement }) => {
    await expect(await within(canvasElement).findByTestId('PageSectionRecommended_Badge')).toHaveTextContent(
      'Recommended',
    );
  },
};
