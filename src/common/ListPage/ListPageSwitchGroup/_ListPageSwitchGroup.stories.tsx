import { ListPageSwitchFilter } from '@common/ListPage/ListPageFilters/ListPageSwitchFilter';
import { StoryObj } from '@storybook/react';
import { disableControls, SbDecorator } from '@test-utils/get-storybook-decorator';
import React from 'react';
import { expect, fn, screen, userEvent, within } from 'storybook/test';
import { ListPageSwitchGroup, ListPageSwitchGroupProps } from './ListPageSwitchGroup';

export default {
  ...SbDecorator({
    title: 'BuildingBlocks/ListPage/ListPageSwitchGroup',
    component: ListPageSwitchGroup,
    extra: {
      ...disableControls(['']),
    },
  }),
};

/**
 * We create the story type referencing its component
 */
type Story = StoryObj<typeof ListPageSwitchGroup>;

export const ListPageSwitchGroupStory: Story = {
  args: {
    filter: new ListPageSwitchFilter({
      name: 'Visibility',
      queryParam: 'visibility',
      hidden: false,
      options: [{ name: 'hidden', labelText: 'Hidden only' }],
    }),
    listState: { filters: {} },
    listActions: { setFilter: fn(), setFilters: fn(), setFiltersModified: fn() },
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
  },
};
