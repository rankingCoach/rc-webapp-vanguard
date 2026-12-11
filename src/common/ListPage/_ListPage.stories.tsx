import { ListPage, type ListPageProps, type ListPageQuickFilterProps } from '@common/ListPage/ListPage';
import { ListPageCheckboxFilter } from '@common/ListPage/ListPageFilters/ListPageCheckboxFilter';
import { ListPageDateRangeFilter } from '@common/ListPage/ListPageFilters/ListPageDateRangeFilter';
import { ListPageSelectorFilter } from '@common/ListPage/ListPageFilters/ListPageSelectorFilter';
import { ListPageSwitchFilter } from '@common/ListPage/ListPageFilters/ListPageSwitchFilter';
import {
  ListPageSwitchGroup,
  type ListPageSwitchGroupProps,
} from '@common/ListPage/ListPageSwitchGroup/ListPageSwitchGroup';
import {
  getListPageStoryState,
  resetListPageStoryStore,
  setListPageStoryState,
  useListPageStoryBinding,
} from '@common/ListPage/list-page.story-fixtures';
import { ListPageStoryLegend } from '@common/ListPage/stories/ListPageStoryLegend/ListPageStoryLegend';
import { LIST_PAGE_STORY_RANGES } from '@common/ListPage/stories/list-page-story-ranges';
import { SurfaceCard } from '@common/SurfaceCard/SurfaceCard';
import { dFlex } from '@globalStyles';
import { classNames } from '@helpers/classNames';
import { translationService } from '@services/translation.service';
import { StoryObj } from '@storybook/react';
import { disableControls, SbDecorator } from '@test-utils/get-storybook-decorator';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { IconNames } from '@vanguard/Icon';
import { Text, TextTypes } from '@vanguard/Text/Text';
import { ToggleButton } from '@vanguard/ToggleButton/ToggleButton';
import { ToggleButtonGroup } from '@vanguard/ToggleButtonGroup/ToggleButtonGroup';
import React from 'react';
import { expect, fn, waitFor, within } from 'storybook/test';

type DemoListItem = { id: number; title: string; text: string; status: string };

const demoPosts: DemoListItem[] = [
  {
    id: 1,
    title: 'Summer sale starts Friday',
    text: 'Fresh arrivals, signed editions and 20% off all graphic novels until Sunday.',
    status: 'Published',
  },
  {
    id: 2,
    title: 'Meet the author: signing event',
    text: "Join us on Saturday at 3 pm in the shop for a signing and a Q&A with the author of this month's bestseller.",
    status: 'Draft',
  },
];

const Card: React.FC<{ item: unknown }> = ({ item }) => {
  const post = item as DemoListItem;

  return (
    <SurfaceCard padded>
      <Text type={TextTypes.textIntro} translate={false}>
        {post.title}
      </Text>
      <Text translate={false}>{post.text}</Text>
      <Text translate={false}>{post.status}</Text>
    </SurfaceCard>
  );
};

const expectVisible = async (canvasElement: HTMLElement, text: string) => {
  const canvas = within(canvasElement);
  await waitFor(() => expect(canvas.getByText(text)).toBeVisible(), { timeout: 5000 });
};

// Story-local stand-ins for rc-webapp's Post enums (the swagger models stay in rc-webapp).
const PostType = { POST: 'POST', EVENT: 'EVENT' } as const;
const PostStatus = {
  PUBLISHING: 'PUBLISHING',
  PUBLISHED: 'PUBLISHED',
  NOT_APPROVED: 'NOT_APPROVED',
  DRAFT: 'DRAFT',
  ERROR: 'ERROR',
} as const;

// Vanguard's Storybook has no rcDesignLanguage toolbar yet: the story sets the body attribute itself.
const withDesignLanguageAttribute = () => {
  document.body.setAttribute('data-design-language', '');
  return () => document.body.removeAttribute('data-design-language');
};

/** ListPage bound to the story's list state, as an rc-webapp container binds it to a slice. */
const StoryListPage = (props: ListPageProps<unknown>) => <ListPage {...props} {...useListPageStoryBinding()} />;

const StorySwitchGroup = (props: ListPageSwitchGroupProps) => (
  <ListPageSwitchGroup {...props} {...useListPageStoryBinding()} />
);

export default {
  ...SbDecorator({
    title: 'common/ListPage',
    component: ListPage,
    extra: {
      argTypes: {
        ...disableControls(['listState', 'listActions', 'endMessage', 'refreshFunction', 'nextFunction']),
      },
    },
    opts: {
      fullScreen: true,
    },
  }),
  beforeEach: resetListPageStoryStore,
  render: (args: ListPageProps<unknown>) => <StoryListPage {...args} />,
};

type Story = StoryObj<typeof ListPage>;

export const _ListPageDefault: Story = {
  args: {
    title: 'Planner',
    subTitle: 'Plan, schedule, and track your posts.',
    Card: () => null,
    dataLength: 0,
    hasMore: false,
    testId: 'default-list-page',
    nextFunction: fn(),
    refreshFunction: fn(),
  },
  play: ({ canvasElement }) => expectVisible(canvasElement, 'Planner'),
};

export const _ListPageEmpty: Story = {
  args: {
    testId: 'empty-list-page',
    title: 'Empty List Page',
    subTitle: 'No items found',
    emptyState: true,
    emptyTitle: 'No items found',
    emptySubtitle: 'There are no items to display',
    dataLength: 0,
    hasMore: false,
    nextFunction: fn(),
    refreshFunction: fn(),
    Card: Card,
  },
};

export const _ListPageWithAction: Story = {
  args: {
    testId: 'list-page-with-action',
    title: 'List Page with Action',
    subTitle: 'Demonstrate the action button',
    dataLength: 2,
    items: demoPosts,
    hasMore: false,
    Card: Card,
    nextFunction: fn(),
    refreshFunction: fn(),
    action: {
      text: 'Click Me',
      cta: fn(),
      iconLeft: IconNames.add,
    },
  },
  play: ({ canvasElement }) => expectVisible(canvasElement, 'Click Me'),
};

export const _ListPageWithFilters: Story = {
  args: {
    testId: 'list-page-with-action',
    title: 'List Page with Action',
    subTitle: 'Demonstrate the action button',
    dataLength: 2,
    items: demoPosts,
    hasMore: false,
    Card: Card,
    nextFunction: fn(),
    refreshFunction: fn(),
    action: {
      text: 'Click Me',
      cta: fn(),
      iconLeft: IconNames.add,
    },
    filters: {
      elements: [
        new ListPageCheckboxFilter<string>({
          name: 'Content type',
          queryParam: 'type',
          querySerializationType: 'array',
          options: [
            { name: PostType.POST, labelText: 'Posts' },
            { name: PostType.EVENT, labelText: 'Events' },
          ],
        }),
      ],
      automaticRequest: true,
    },
  },
};

export const _ListPageWithMultipleFilters: Story = {
  args: {
    testId: 'list-page-with-action',
    title: 'List Page with Action',
    subTitle: 'Demonstrate the action button',
    dataLength: 2,
    items: demoPosts,
    hasMore: false,
    Card: Card,
    nextFunction: fn(),
    refreshFunction: fn(),
    action: {
      text: 'Click Me',
      cta: fn(),
      iconLeft: IconNames.add,
    },
    filters: {
      elements: [
        new ListPageCheckboxFilter<string>({
          name: 'Content type',
          queryParam: 'type',
          querySerializationType: 'array',
          options: [
            { name: PostType.POST, labelText: 'Posts' },
            { name: PostType.EVENT, labelText: 'Events' },
          ],
        }),
        new ListPageCheckboxFilter<string>({
          name: 'Post status',
          queryParam: 'status',
          querySerializationType: 'individual',
          options: [
            {
              name: PostStatus.PUBLISHING,
              labelText: 'Publishing',
            },
            {
              name: PostStatus.PUBLISHED,
              labelText: 'Published',
            },
            {
              name: PostStatus.NOT_APPROVED,
              labelText: 'Not approved',
            },
            {
              name: PostStatus.DRAFT,
              labelText: 'Draft',
            },
            {
              name: PostStatus.ERROR,
              labelText: 'Error while publishing',
            },
          ],
        }),
        new ListPageSelectorFilter({
          name: 'Sort by',
          queryParam: 'sort',
          options: [
            {
              value: 'DATE_ASC',
              title: 'Creation date ascending',
            },
            {
              value: 'DATE_DESC',
              title: 'Creation date descending',
            },
            {
              value: 'REACH_ASC',
              title: 'Reach ascending',
            },
            {
              value: 'REACH_DESC',
              title: 'Reach descending',
            },
          ],
        }),
      ],
      automaticRequest: false,
    },
  },
};

export const _ListPageWithHiddenInput: Story = {
  args: {
    testId: 'list-page-with-hidden-input',
    title: 'List Page with Hidden input',
    subTitle: 'Demonstrate the action button',
    dataLength: 2,
    items: demoPosts,
    hasMore: false,
    Card: Card,
    nextFunction: fn(),
    refreshFunction: fn(),
    action: {
      text: 'Click Me',
      cta: fn(),
      iconLeft: IconNames.add,
    },
    filters: {
      elements: [
        new ListPageCheckboxFilter<string>({
          name: 'Content type',
          queryParam: 'contentType',
          querySerializationType: 'array',
          options: [
            { name: PostType.POST, labelText: 'Posts' },
            { name: PostType.EVENT, labelText: 'Events' },
          ],
        }),
        new ListPageSwitchFilter({
          name: 'Switch',
          disabled: (filters) => {
            return filters?.contentType?.[PostType.POST] === true;
          },
          hidden: true,
          queryParam: 'SHOW_POSTS_WITH_COMMENTS',
          options: [{ name: PostType.POST, labelText: 'Posts' }],
        }),
        new ListPageCheckboxFilter<string>({
          name: 'Post status',
          queryParam: 'status',
          querySerializationType: 'individual',
          options: [
            {
              name: PostStatus.PUBLISHING,
              labelText: 'Publishing',
            },
            {
              name: PostStatus.PUBLISHED,
              labelText: 'Published',
            },
            {
              name: PostStatus.NOT_APPROVED,
              labelText: 'Not approved',
            },
            {
              name: PostStatus.DRAFT,
              labelText: 'Draft',
            },
            {
              name: PostStatus.ERROR,
              labelText: 'Error while publishing',
            },
          ],
        }),
        new ListPageSelectorFilter({
          name: 'Sort by',
          queryParam: 'sort',
          options: [
            {
              value: 'DATE_ASC',
              title: 'Creation date ascending',
            },
            {
              value: 'DATE_DESC',
              title: 'Creation date descending',
            },
            {
              value: 'REACH_ASC',
              title: 'Reach ascending',
            },
            {
              value: 'REACH_DESC',
              title: 'Reach descending',
            },
          ],
        }),
        new ListPageSelectorFilter({
          name: 'Sort by',
          queryParam: 'sort',
          options: [
            {
              value: 'DATE_ASC',
              title: 'Creation date ascending',
            },
            {
              value: 'DATE_DESC',
              title: 'Creation date descending',
            },
            {
              value: 'REACH_ASC',
              title: 'Reach ascending',
            },
            {
              value: 'REACH_DESC',
              title: 'Reach descending',
            },
          ],
        }),
      ],
      automaticRequest: false,
    },
  },
};

export const _ListPageWithHiddenInputAndCustomFilterSlot: Story = {
  args: {
    testId: 'list-page-with-hidden-input',
    title: 'List Page with Hidden input',
    subTitle: 'Demonstrate the action button',
    dataLength: 2,
    items: demoPosts,
    hasMore: false,
    slots: {
      filterSlot: (
        <StorySwitchGroup
          filter={
            new ListPageSwitchFilter({
              name: '',
              disabled: (filters) => {
                return filters?.contentType?.[PostType.POST] === true;
              },
              hidden: false,
              queryParam: 'SHOW_POSTS_WITH_COMMENTS',
              options: [{ name: 'SHOW_POSTS_WITH_COMMENTS', labelText: 'Show posts with comments' }],
            })
          }
        />
      ),
    },
    Card: Card,
    nextFunction: fn(),
    refreshFunction: fn(),
    action: {
      text: 'Click Me',
      cta: fn(),
      iconLeft: IconNames.add,
    },
    filters: {
      elements: [
        new ListPageCheckboxFilter<string>({
          name: 'Content type',
          queryParam: 'contentType',
          querySerializationType: 'array',
          options: [
            { name: PostType.POST, labelText: 'Posts' },
            { name: PostType.EVENT, labelText: 'Events' },
          ],
        }),
        new ListPageCheckboxFilter<string>({
          name: 'Post status',
          queryParam: 'status',
          querySerializationType: 'individual',
          options: [
            {
              name: PostStatus.PUBLISHING,
              labelText: 'Publishing',
            },
            {
              name: PostStatus.PUBLISHED,
              labelText: 'Published',
            },
            {
              name: PostStatus.NOT_APPROVED,
              labelText: 'Not approved',
            },
            {
              name: PostStatus.DRAFT,
              labelText: 'Draft',
            },
            {
              name: PostStatus.ERROR,
              labelText: 'Error while publishing',
            },
          ],
        }),
        new ListPageDateRangeFilter({
          queryParam: 'created',
          ranges: LIST_PAGE_STORY_RANGES,
          max: new Date(),
        }),
      ],
      automaticRequest: false,
    },
  },
};

export const _ListPageWithCustomBottomSection: Story = {
  args: {
    testId: 'list-page-with-action',
    title: 'List Page with Action',
    subTitle: 'Demonstrate the action button',
    dataLength: 2,
    items: demoPosts,
    hasMore: false,
    Card: Card,
    nextFunction: fn(),
    refreshFunction: fn(),
    filters: {
      elements: [
        new ListPageCheckboxFilter<string>({
          name: 'Content type',
          queryParam: 'type',
          querySerializationType: 'array',
          options: [
            { name: PostType.POST, labelText: 'Posts' },
            { name: PostType.EVENT, labelText: 'Events' },
          ],
        }),
      ],
      automaticRequest: true,
    },
    headerBottomSection: <ListPageStoryLegend />,
  },
};

export const _ListPageWithHeaderCustomSection2: Story = {
  args: {
    testId: 'list-page-with-action',
    title: 'List Page with Action',
    subTitle: 'Demonstrate the action button',
    dataLength: 2,
    items: demoPosts,
    hasMore: false,
    Card: Card,
    nextFunction: fn(),
    refreshFunction: fn(),
    action: {
      text: 'Click Me',
      cta: fn(),
      iconLeft: IconNames.add,
    },
    filters: {
      elements: [
        new ListPageCheckboxFilter<string>({
          name: 'Content type',
          queryParam: 'type',
          querySerializationType: 'array',
          options: [
            { name: PostType.POST, labelText: 'Posts' },
            { name: PostType.EVENT, labelText: 'Events' },
          ],
        }),
        new ListPageSelectorFilter({
          name: 'Sort by',
          queryParam: 'sort',
          options: [
            {
              value: 'DATE_ASC',
              title: 'Creation date ascending',
            },
            {
              value: 'DATE_DESC',
              title: 'Creation date descending',
            },
            {
              value: 'REACH_ASC',
              title: 'Reach ascending',
            },
            {
              value: 'REACH_DESC',
              title: 'Reach descending',
            },
          ],
        }),
      ],
      automaticRequest: true,
    },
    headerFiltersDisplayMode: 'checkbox',
    headerActionsCustomSection: (
      <div className={classNames(dFlex)}>
        <Button size={ButtonSizes.extraLarge} onClick={fn()}>
          Create a series
        </Button>
        <Button onClick={fn()} type={ButtonTypes.muted} size={ButtonSizes.extraLarge}>
          Show drafts
        </Button>
      </div>
    ),
    headerBottomSection: <ListPageStoryLegend />,
  },
};

export const _ListPageInitialLoad: Story = {
  beforeEach: () => {
    setListPageStoryState({ initialLoad: true });
  },
  args: {
    testId: 'list-page-initial-load',
    title: 'Planner',
    subTitle: 'Plan, schedule, and track your posts.',
    Card: Card,
    dataLength: 0,
    items: [],
    hasMore: true,
    nextFunction: fn(),
    refreshFunction: fn(),
    headerCustomSection: <Text>Filters are hidden while the first page loads</Text>,
  },
  play: async ({ canvasElement }) => {
    await expectVisible(canvasElement, 'Planner');
    await expect(within(canvasElement).queryByText('Filters are hidden while the first page loads')).toBeNull();
  },
};

export const _ListPageCardsLayout: Story = {
  args: {
    testId: 'list-page-cards-layout',
    title: 'Planner',
    subTitle: 'Plan, schedule, and track your posts.',
    layout: 'cards',
    Card: Card,
    dataLength: 2,
    items: demoPosts,
    hasMore: false,
    nextFunction: fn(),
    refreshFunction: fn(),
  },
  play: ({ canvasElement }) => expectVisible(canvasElement, 'Summer sale starts Friday'),
};

/**
 * P11's quick filter for the stories: a segment "All / Published" that writes `filters.status` and applies at once.
 */
const StoryQuickFilter = (props: ListPageQuickFilterProps) => {
  const { listState, listActions, applyFilters } = props;
  const isPublishedOnly = listState?.filters?.status?.[PostStatus.PUBLISHED] === true;

  return (
    <ToggleButtonGroup
      variant="segmented"
      rounded
      segmentedSize="large"
      exclusive
      data-testid="story-quick-filter"
      value={isPublishedOnly ? 'published' : 'all'}
      onChange={(_event, value) => {
        if (!value) {
          return;
        }
        listActions?.setFilter('status', value === 'published' ? { [PostStatus.PUBLISHED]: true } : {});
        applyFilters();
      }}
    >
      <ToggleButton value="all">{translationService.get('All').value}</ToggleButton>
      <ToggleButton value="published">{translationService.get('Published').value}</ToggleButton>
    </ToggleButtonGroup>
  );
};

const QUICK_FILTER_STORY_ARGS = {
  testId: 'list-page-quick-filter-story',
  title: 'Posts',
  subTitle: 'Manage your posts or create a new one.',
  layout: 'cards' as const,
  Card: Card,
  dataLength: 2,
  items: demoPosts,
  hasMore: false,
  slots: { quickFilter: StoryQuickFilter },
  filters: {
    elements: [
      new ListPageCheckboxFilter<string>({
        name: 'Post status',
        queryParam: 'status',
        querySerializationType: 'individual',
        options: [
          { name: PostStatus.PUBLISHED, labelText: 'Published' },
          { name: PostStatus.DRAFT, labelText: 'Draft' },
        ],
      }),
      new ListPageDateRangeFilter({
        queryParam: 'created',
        ranges: LIST_PAGE_STORY_RANGES,
        max: new Date(),
      }),
    ],
    automaticRequest: false,
  },
};

const isPhoneViewport = () => window.matchMedia('(max-width:767px)').matches;

/**
 * P11 with the design language on: below 768 px the quick filter sits above one line of "Filter" and the date range
 * (check at 390 px); wider, the filter row is unchanged ("Open filters" and the date range). A quick filter tap
 * refreshes the list at once.
 */
export const _ListPageQuickFilterDesignLanguageOn: Story = {
  beforeEach: withDesignLanguageAttribute,
  args: { ...QUICK_FILTER_STORY_ARGS, nextFunction: fn(), refreshFunction: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expectVisible(canvasElement, 'Summer sale starts Friday');
    await expect(await canvas.findByTestId('list-page-open-filters')).toBeInTheDocument();
    await expect(canvas.getByTestId('list-page-date-range')).toBeInTheDocument();
    if (!isPhoneViewport()) {
      await expect(canvas.queryByTestId('list-page-quick-filter')).toBeNull();
      return;
    }
    await expect(canvas.getByTestId('list-page-open-filters')).toHaveTextContent('Filter');
    const refreshCallsBefore = (args.refreshFunction as ReturnType<typeof fn>).mock.calls.length;
    (await canvas.findByRole('button', { name: 'Published' })).click();
    await waitFor(() =>
      expect((args.refreshFunction as ReturnType<typeof fn>).mock.calls.length).toBeGreaterThan(refreshCallsBefore),
    );
  },
};

/** P11 with the design language off: no quick filter at any width, the filter row as today. */
export const _ListPageQuickFilterDesignLanguageOff: Story = {
  args: { ...QUICK_FILTER_STORY_ARGS, nextFunction: fn(), refreshFunction: fn() },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expectVisible(canvasElement, 'Summer sale starts Friday');
    await expect(canvas.queryByTestId('list-page-quick-filter')).toBeNull();
    await expect(await canvas.findByTestId('list-page-open-filters')).toHaveTextContent('Open filters');
  },
};

/** The short "Filter" label at every width (`compactFilterButton`, GST-56 / SWP-13), design language on. */
export const _ListPageCompactFilterButtonDesignLanguageOn: Story = {
  beforeEach: withDesignLanguageAttribute,
  args: { ...QUICK_FILTER_STORY_ARGS, slots: {}, compactFilterButton: true, nextFunction: fn(), refreshFunction: fn() },
  play: async ({ canvasElement }) => {
    await expect(await within(canvasElement).findByTestId('list-page-open-filters')).toHaveTextContent(/^Filter$/);
  },
};

const NO_MATCH_STORY_ARGS = {
  ...QUICK_FILTER_STORY_ARGS,
  testId: 'list-page-no-match-story',
  slots: {},
  items: [],
  dataLength: 0,
  hasMore: false,
  noMatchTitle: 'No reviews match your filter',
};

/** Story `beforeEach`: "Published" ticked in the status filter, the list came back empty. */
const seedPublishedStatusFilter = () => {
  setListPageStoryState({ filters: { status: { PUBLISHED: true } } });
};

/**
 * P12 with the design language on: a filter without a match shows the empty block with "Reset filters" in place of the
 * end message; the reset clears the status filter and loads the list again.
 */
export const _ListPageNoMatchDesignLanguageOn: Story = {
  beforeEach: [withDesignLanguageAttribute, seedPublishedStatusFilter],
  args: { ...NO_MATCH_STORY_ARGS, nextFunction: fn(), refreshFunction: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByTestId('list-page-no-match', {}, { timeout: 5000 })).toBeVisible();
    await expect(canvas.queryByText('You’ve reached the end of the list.')).toBeNull();
    const refreshCallsBefore = (args.refreshFunction as ReturnType<typeof fn>).mock.calls.length;
    canvas.getByTestId('list-page-filter-reset').click();
    await waitFor(() =>
      expect((args.refreshFunction as ReturnType<typeof fn>).mock.calls.length).toBeGreaterThan(refreshCallsBefore),
    );
    await expect(getListPageStoryState().filters.status).toBeUndefined();
  },
};

/** P12 with the design language off: the same empty, filtered list keeps today's end message. */
export const _ListPageNoMatchDesignLanguageOff: Story = {
  beforeEach: seedPublishedStatusFilter,
  args: { ...NO_MATCH_STORY_ARGS, nextFunction: fn(), refreshFunction: fn() },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expectVisible(canvasElement, 'You’ve reached the end of the list.');
    await expect(canvas.queryByTestId('list-page-no-match')).toBeNull();
  },
};

const REQUEST_ERROR_STORY_ARGS = {
  ...NO_MATCH_STORY_ARGS,
  testId: 'list-page-request-error-story',
  noMatchTitle: undefined,
  hasMore: true,
};

/** Story `beforeEach`: the list request failed (`itemsRequestError`), nothing loaded. */
const seedFailedListRequest = () => {
  setListPageStoryState({ itemsRequestError: true });
};

/**
 * P13 with the design language on: a failed list request shows the list error with "Try again" in place of the loader;
 * "Try again" loads the list again.
 */
export const _ListPageRequestErrorDesignLanguageOn: Story = {
  beforeEach: [withDesignLanguageAttribute, seedFailedListRequest],
  args: { ...REQUEST_ERROR_STORY_ARGS, nextFunction: fn(), refreshFunction: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByTestId('list-page-error', {}, { timeout: 5000 })).toBeVisible();
    const refreshCallsBefore = (args.refreshFunction as ReturnType<typeof fn>).mock.calls.length;
    (await canvas.findByTestId('entity-list-error-retry')).click();
    await waitFor(() =>
      expect((args.refreshFunction as ReturnType<typeof fn>).mock.calls.length).toBeGreaterThan(refreshCallsBefore),
    );
  },
};

/** P13 with the design language off: the failed request keeps today's turning loader, no error block. */
export const _ListPageRequestErrorDesignLanguageOff: Story = {
  beforeEach: seedFailedListRequest,
  args: { ...REQUEST_ERROR_STORY_ARGS, nextFunction: fn(), refreshFunction: fn() },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByTestId('list-page-open-filters')).toBeInTheDocument();
    await expect(canvas.queryByTestId('list-page-error')).toBeNull();
  },
};

/**
 * A page whose header action is not its main task (the mentions' search terms): the `secondary` action type, a muted
 * button. The list's refresh as the round icon button at the end of the filter row (GST-56). Pinned to the design
 * language: glass pills on the cloud.
 */
export const _ListPageWithSecondaryActionAndRefresh: Story = {
  beforeEach: withDesignLanguageAttribute,
  args: {
    testId: 'list-page-secondary-action',
    title: 'Mentions',
    subTitle: 'What the web says about your business.',
    layout: 'cards',
    Card: Card,
    dataLength: 2,
    items: demoPosts,
    hasMore: false,
    nextFunction: fn(),
    refreshFunction: fn(),
    action: {
      type: 'secondary',
      text: 'Search terms',
      cta: fn(),
      iconLeft: IconNames.settings,
      testId: 'list-page-secondary-action-button',
    },
    headerRefreshAction: { label: 'Refresh posts', onClick: fn(), testId: 'list-page-refresh-button' },
    filters: {
      elements: [
        new ListPageCheckboxFilter<string>({
          name: 'Content type',
          queryParam: 'type',
          querySerializationType: 'array',
          options: [
            { name: PostType.POST, labelText: 'Posts' },
            { name: PostType.EVENT, labelText: 'Events' },
          ],
        }),
      ],
      automaticRequest: true,
    },
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expectVisible(canvasElement, 'Search terms');
    const refreshButton = await canvas.findByRole('button', { name: 'Refresh posts' });
    refreshButton.click();
    await waitFor(() => expect(args.headerRefreshAction?.onClick).toHaveBeenCalledTimes(1));
  },
};
