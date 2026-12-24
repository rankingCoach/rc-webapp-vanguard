import type { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { expectClassicPaint, useLook } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';
import { ListPageEmpty, type ListPageEmptyProps } from './ListPageEmpty';

type Story = StoryObj<typeof ListPageEmpty>;

const meta = SbDecorator({
  title: 'BuildingBlocks/ListPage/ListPageEmpty',
  component: ListPageEmpty,
  opts: { fullScreen: true },
});
export default { ...meta };

/** The reviews list without entries (SWP-08 "List without entries"). */
const reviewsEmptyArgs = {
  testId: 'ReputationReviews',
  title: 'Reviews',
  subTitle: 'All your reviews from Google, Facebook and other sources in one place.',
  emptyTitle: 'You currently have no reviews',
  emptySubtitle: 'Once you receive reviews, they will be displayed here.',
  Card: () => null,
};

const OWN_PICTURE =
  'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="160" height="96"%3E%3Crect width="160" height="96" rx="16" fill="%23b9c5d8"/%3E%3C/svg%3E';

// The empty page renders no list: the infinite-loader props of ListPageProps stay unused.
const renderOnCloud = (args: typeof reviewsEmptyArgs & { layout?: 'panel' | 'cards'; emptySvgIcon?: string }) => (
  <div style={{ padding: 32, maxWidth: 1000 }}>
    <ListPageEmpty {...(args as unknown as ListPageEmptyProps<unknown>)} />
  </div>
);

/** The one empty block, a tinted disc with the inbox icon, in a white card. */
export const Panel: Story = {
  render: () => renderOnCloud(reviewsEmptyArgs),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByTestId('list-page-empty-block')).toBeInTheDocument();
    await expect(canvas.getByTestId('ReputationReviews_Empty')).toBeInTheDocument();
    await expectClassicPaint(canvasElement, 'panel layout');
  },
};

/** Cards layout: the same block. */
export const Cards: Story = {
  render: () => renderOnCloud({ ...reviewsEmptyArgs, layout: 'cards' }),
  play: async ({ canvasElement }) => {
    await expect(await within(canvasElement).findByTestId('list-page-empty-block')).toBeInTheDocument();
  },
};

/** A page that brings its own picture keeps it. */
export const OwnPicture: Story = {
  render: () => renderOnCloud({ ...reviewsEmptyArgs, emptySvgIcon: OWN_PICTURE }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByText('You currently have no reviews')).toBeInTheDocument();
    await expect(canvas.getByRole('img')).toHaveAttribute('src', OWN_PICTURE);
    await expect(canvas.queryByTestId('list-page-empty-block')).toBeNull();
    await expectClassicPaint(canvasElement, 'own picture');
  },
};

export const DefaultLook: Story = {
  beforeEach: useLook('default'),
  render: () => renderOnCloud(reviewsEmptyArgs),
};
