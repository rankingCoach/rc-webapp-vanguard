import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { EngagementPlannerCalendarLoader } from './EngagementPlannerCalendarLoader';

const meta = {
  title: 'Components/EngagementPlannerCalendarLoader',
  component: EngagementPlannerCalendarLoader,
  args: { loading: true },
} satisfies Meta<typeof EngagementPlannerCalendarLoader>;

export default meta;
type Story = StoryObj<typeof meta>;

export const EngagementPlannerCalendarLoaderStory: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getAllByTestId('Skeleton')).toHaveLength(27);
  },
};
