import type { Meta, StoryObj } from '@storybook/react-vite';
import { expectClassicPaint } from '@test-utils/storybook-preset-styles';
import { IconNames } from '@vanguard/Icon/IconNames';
import { expect, within } from 'storybook/test';
import { EngagementBoxCards } from './EngagementBoxCards';

const meta = {
  title: 'Components/EngagementBoxCards',
  component: EngagementBoxCards,
  args: {
    items: [
      { type: 'posts', name: 'Posts', total: 4, iconName: IconNames.add, description: 'Recent posts' },
      { type: 'events', name: 'Events', total: 3, iconName: IconNames.add, description: 'Recent events' },
    ],
  },
} satisfies Meta<typeof EngagementBoxCards>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Classic: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTestId('EngagementBoxCards_posts')).toHaveTextContent('4');
    await expect(canvas.getByTestId('EngagementBoxCards_events')).toHaveTextContent('3');
    await expectClassicPaint(canvasElement, 'engagement boxes');
  },
};
export const Dark: Story = { ...Classic, globals: { theme: 'dark' } };
