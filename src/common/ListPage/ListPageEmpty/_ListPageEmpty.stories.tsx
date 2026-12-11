import type { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { expect, within } from 'storybook/test';
import { ListPageEmpty, type ListPageEmptyProps } from './ListPageEmpty';

type Story = StoryObj<typeof ListPageEmpty>;

const meta = SbDecorator({
  title: 'BuildingBlocks/ListPage/ListPageEmpty',
  component: ListPageEmpty,
  opts: { fullScreen: true },
});
// Vanguard's Storybook has no rcDesignLanguage toolbar yet: the story sets the body attribute itself.
const withDesignLanguageAttribute = () => {
  document.body.setAttribute('data-design-language', '');
  return () => document.body.removeAttribute('data-design-language');
};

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

// The empty page renders no list: the infinite-loader props of ListPageProps stay unused.
const renderOnCloud = (args: typeof reviewsEmptyArgs & { layout?: 'panel' | 'cards' }) => (
  <div style={{ padding: 32, maxWidth: 1000 }}>
    <ListPageEmpty {...(args as unknown as ListPageEmptyProps<unknown>)} />
  </div>
);

/** Design language on: the one empty block, a tinted disc with the inbox icon, in a white card. */
export const DesignLanguageOn: Story = {
  beforeEach: withDesignLanguageAttribute,
  render: () => renderOnCloud(reviewsEmptyArgs),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByTestId('list-page-empty-block')).toBeInTheDocument();
    await expect(canvas.getByTestId('ReputationReviews_Empty')).toBeInTheDocument();
  },
};

/** Design language on, cards layout: the same block. */
export const DesignLanguageOnCards: Story = {
  beforeEach: withDesignLanguageAttribute,
  render: () => renderOnCloud({ ...reviewsEmptyArgs, layout: 'cards' }),
  play: async ({ canvasElement }) => {
    await expect(await within(canvasElement).findByTestId('list-page-empty-block')).toBeInTheDocument();
  },
};

/** Design language off: the UFO picture with its offset, as today. */
export const DesignLanguageOff: Story = {
  render: () => renderOnCloud(reviewsEmptyArgs),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByText('You currently have no reviews')).toBeInTheDocument();
    await expect(canvas.queryByTestId('list-page-empty-block')).toBeNull();
  },
};
