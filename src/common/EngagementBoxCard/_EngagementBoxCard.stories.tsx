import type { Meta, StoryObj } from '@storybook/react-vite';
import { expectClassicPaint } from '@test-utils/storybook-preset-styles';
import { IconNames } from '@vanguard/Icon/IconNames';
import { expect, fn, userEvent, within } from 'storybook/test';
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

const classicCard = (dark: boolean): Story => ({
  ...(dark && { globals: { theme: 'dark' } }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('17')).toBeVisible();
    await expect(canvas.getByTestId('posts_IconTile')).toHaveStyle({ width: '40px', borderRadius: '12px' });
    await expectClassicPaint(canvasElement, 'engagement box');
  },
});

export const Classic: Story = classicCard(false);
export const Dark: Story = classicCard(true);

/** The list link stretches over the card; the create button keeps its own click. */
export const WholeCardOpensTheList: Story = {
  args: { onLinkClick: fn(), onCtaClick: fn() },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const { left, top } = canvas.getByText('17').getBoundingClientRect();
    await userEvent.click(document.elementFromPoint(left + 2, top + 2)!);
    await expect(args.onLinkClick).toHaveBeenCalledOnce();
    await userEvent.click(canvas.getByRole('button', { name: 'Create post' }));
    await expect(args.onCtaClick).toHaveBeenCalledOnce();
    await expect(args.onLinkClick).toHaveBeenCalledOnce();
  },
};
