import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { IconNames } from '@vanguard/Icon/IconNames';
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

const look = (enabled: boolean) => () => {
  const { body } = document;
  const previous = body.getAttribute('data-design-language');
  if (enabled) body.setAttribute('data-design-language', '');
  else body.removeAttribute('data-design-language');
  return () => {
    if (previous === null) body.removeAttribute('data-design-language');
    else body.setAttribute('data-design-language', previous);
  };
};

export const Classic: Story = {
  beforeEach: look(false),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTestId('EngagementBoxCards_posts')).toHaveTextContent('4');
    await expect(canvas.getByTestId('EngagementBoxCards_events')).toHaveTextContent('3');
  },
};
export const DesignLanguage: Story = {
  ...Classic,
  beforeEach: look(true),
  globals: { theme: 'dark' },
};
