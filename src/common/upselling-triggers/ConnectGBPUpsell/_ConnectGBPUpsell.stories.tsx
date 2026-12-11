import { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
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
    await expect(await within(canvasElement).findByText('Needs your attention')).toBeInTheDocument();
  },
};

export const DesignLanguage: Story = {
  beforeEach: () => {
    document.body.setAttribute('data-design-language', '');
    return () => document.body.removeAttribute('data-design-language');
  },
  render: () => <ConnectGBPUpsell onConnect={() => undefined} />,
  play: async ({ canvasElement }) => {
    await expect(await within(canvasElement).findByTestId('PageSectionRecommended_Badge')).toHaveTextContent(
      'Needs your attention',
    );
  },
};
