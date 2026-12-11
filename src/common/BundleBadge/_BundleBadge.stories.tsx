import { StoryObj } from '@storybook/react';
import { disableControls, SbDecorator } from '@test-utils/get-storybook-decorator';
import { expect, fn, waitFor, within } from 'storybook/test';
import { BundleBadge } from './BundleBadge';

export default {
  ...SbDecorator({
    title: 'BuildingBlocks/BundleBadge',
    component: BundleBadge,
    extra: {
      ...disableControls([]),
    },
  }),
};

type Story = StoryObj<typeof BundleBadge>;

/** The feature count is data: switch `features` in the controls (two to four are used in the upsell header). */
export const BundleBadgeStory: Story = {
  args: {
    percent: '25%',
    features: ['Social', 'SEO', 'Reviews'],
    centerHeadline: 'Get more for less',
    buttonLabel: 'Learn more',
    onButtonClick: fn(),
    size: 240,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getByText('Learn more')).toBeVisible(), { timeout: 5000 });
  },
};

export const BundleBadgeLongHeadline: Story = {
  args: {
    percent: '30%',
    features: ['Social', 'SEO', 'Reviews', 'Ads'],
    centerHeadline: 'Get even more for much less every month',
    buttonLabel: 'See all bundle options',
    onButtonClick: fn(),
    size: 240,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getByText('See all bundle options')).toBeVisible(), { timeout: 5000 });
  },
};
