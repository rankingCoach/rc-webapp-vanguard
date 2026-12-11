import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { PresenceInsightsBodyPlaceholder } from './PresenceInsightsBodyPlaceholder';

const meta = {
  title: 'Components/PresenceInsightsBodyPlaceholder',
  component: PresenceInsightsBodyPlaceholder,
} satisfies Meta<typeof PresenceInsightsBodyPlaceholder>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Loading: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getAllByTestId('Skeleton')).toHaveLength(4);
  },
};
