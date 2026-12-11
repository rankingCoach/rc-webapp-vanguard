import type { Meta, StoryObj } from '@storybook/react-vite';
import { IconNames } from '@vanguard/Icon/IconNames';
import { useLayoutEffect } from 'react';
import { expect, fn, within } from 'storybook/test';
import { EngagementBoxCard } from './EngagementBoxCard';

const meta = {
  title: 'Components/EngagementBoxCard',
  component: EngagementBoxCard,
  args: {
    name: 'Posts',
    total: 17,
    iconName: IconNames.message,
    description: 'Published this month',
    ctaText: 'Create post',
    onCtaClick: fn(),
    linkText: 'See posts',
    onLinkClick: fn(),
    testId: 'posts',
  },
} satisfies Meta<typeof EngagementBoxCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Classic: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('17')).toBeVisible();
  },
};

export const DesignLanguage: Story = {
  decorators: [
    (Story) => {
      useLayoutEffect(() => {
        const attribute = 'data-design-language';
        const previous = document.body.getAttribute(attribute);
        document.body.setAttribute(attribute, '');
        return () => {
          if (previous === null) document.body.removeAttribute(attribute);
          else document.body.setAttribute(attribute, previous);
        };
      }, []);
      return <Story />;
    },
  ],
  play: async ({ canvasElement }) => {
    await expect(await within(canvasElement).findByTestId('posts_IconTile')).toBeVisible();
  },
};
