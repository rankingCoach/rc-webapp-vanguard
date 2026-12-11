import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { AutomatedRepliesTutorial } from './AutomatedRepliesTutorial';

const image = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

const meta = {
  title: 'Components/AutomatedRepliesTutorial',
  component: AutomatedRepliesTutorial,
  args: { animationSources: { accelerate: image, customise: image, context: image } },
} satisfies Meta<typeof AutomatedRepliesTutorial>;

export default meta;
type Story = StoryObj<typeof meta>;

export const AutomatedRepliesTutorialStory: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getAllByRole('img')).toHaveLength(3);
    await expect(canvas.getByText('Adaptive AI Assistant')).toBeVisible();
  },
};
