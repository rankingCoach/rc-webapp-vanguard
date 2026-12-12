import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { BusinessDirectories, ListingCheckerContent } from './BusinessDirectories';

const checkerStats = { total: 10, listed: 3, notListed: 5, incomplete: 2 };
const meta = {
  title: 'Components/BusinessDirectories',
  component: BusinessDirectories,
  args: {
    loaded: true,
    isConnected: false,
    isFullyOperational: true,
    dataSource: 'checker',
    canPublish: false,
    canManageOnlinePresence: true,
    checkerStats,
    directoriesStats: { total: 10, noAccess: 3, publishing: 2, published: 5 },
    onViewListings: fn(),
  },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 400 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof BusinessDirectories>;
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

const dark = { beforeEach: look(true), globals: { theme: 'dark' } };

export const Checker: Story = {
  beforeEach: look(false),
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Not found in 50% of directories')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'See details' }));
    await expect(args.onViewListings).toHaveBeenCalledOnce();
  },
};
export const Service: Story = {
  ...dark,
  args: { isConnected: true, dataSource: 'listingService' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Published')).toBeVisible();
    await expect(canvas.getByText('5/50%')).toBeVisible();
  },
};
export const InlineChecker: Story = {
  ...dark,
  render: () => <ListingCheckerContent {...checkerStats} inlineCountAndLegend />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Not found in 50% of directories')).toBeVisible();
    await expect(canvas.getByText('3 (30%)')).toBeVisible();
  },
};
export const Loading: Story = {
  ...dark,
  args: { loaded: false },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getAllByTestId('Skeleton')).toHaveLength(4);
  },
};
