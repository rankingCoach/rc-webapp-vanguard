import type { Meta, StoryObj } from '@storybook/react-vite';
import { expectClassicPaint } from '@test-utils/storybook-preset-styles';
import { AvatarIconMap } from '@vanguard/Avatar/Avatar.enum';
import { expect, fn, within } from 'storybook/test';
import { ListingServiceTitle } from './ListingServiceTitle';

const meta = {
  title: 'Vanguard/ListingServiceTitle',
  component: ListingServiceTitle,
  args: {
    avatarIcon: AvatarIconMap.facebook,
    smallAvatarIcon: AvatarIconMap.instagram,
    title: 'Facebook and Instagram',
    connectedAs: 'Gosh Comics',
    publishedAs: 'Camille Valette',
  },
} satisfies Meta<typeof ListingServiceTitle>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: { disconnectCallback: fn() },
  play: async ({ canvasElement }) => {
    await expectClassicPaint(canvasElement, 'title');
  },
};

/** In a platform card: the smaller logo stays beside the name, with a round badge logo. */
export const InsideSurfaceCard: Story = {
  args: { insideSurfaceCard: true },
  play: async ({ canvasElement }) => {
    const root = within(canvasElement).getByTestId('ListingService_Title');
    await expect(root).toHaveStyle({ flexDirection: 'row' });
    await expect(within(root).getByTestId('ListingService_TitleText')).toHaveStyle({ fontSize: '16px' });
    await expectClassicPaint(root, 'title in a card');
  },
};

export const InsideSurfaceCardDark: Story = { ...InsideSurfaceCard, globals: { theme: 'dark' } };
