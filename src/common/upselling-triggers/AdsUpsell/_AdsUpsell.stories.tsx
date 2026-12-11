import { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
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
    await expect(await within(canvasElement).findByText('Promote your business in minutes')).toBeInTheDocument();
  },
};

export const DesignLanguage: Story = {
  beforeEach: () => {
    document.body.setAttribute('data-design-language', '');
    return () => document.body.removeAttribute('data-design-language');
  },
  render: () => <AdsUpsell onStart={() => undefined} />,
  play: async ({ canvasElement }) => {
    await expect(await within(canvasElement).findByTestId('PageSectionRecommended_Badge')).toHaveTextContent(
      'Recommended',
    );
  },
};
