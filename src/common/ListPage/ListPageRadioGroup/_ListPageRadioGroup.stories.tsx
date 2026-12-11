import { ListPageFilterType } from '@common/ListPage/ListPageFilters/ListPageFilter';
import { ListPageRadioFilter } from '@common/ListPage/ListPageFilters/ListPageRadioFilter';
import { StoryObj } from '@storybook/react';
import { disableControls, SbDecorator } from '@test-utils/get-storybook-decorator';
import React, { useState } from 'react';
import { expect, fn, screen, userEvent, within } from 'storybook/test';
import { ListPageRadioGroup, ListPageRadioGroupProps } from './ListPageRadioGroup';

export default {
  ...SbDecorator({
    title: 'BuildingBlocks/ListPage/ListPageRadioGroup',
    component: ListPageRadioGroup,
    extra: {
      ...disableControls(['']),
    },
  }),
};

/**
 * We create the story type referencing its component
 */
type Story = StoryObj<typeof ListPageRadioGroup>;

const mockFilter = new ListPageRadioFilter({
  name: 'Sort by',
  queryParam: 'sort',
  defaultValue: 'name',
  type: ListPageFilterType.Radio,
  options: [
    {
      name: 'name',
      value: 'name',
      labelText: 'Name',
      elementsCount: 15,
    },
    {
      name: 'date',
      value: 'date',
      labelText: 'Date',
      elementsCount: 25,
    },
    {
      name: 'price',
      value: 'price',
      labelText: 'Price',
      elementsCount: 10,
    },
    {
      name: 'disabled',
      value: 'disabled',
      labelText: 'Disabled Option',
      elementsCount: 0,
    },
  ],
});

// The list state and actions a container would hand the group
const mockListState = {
  filters: {
    sort: 'name',
  },
};

const mockListActions = {
  setFilter: fn(),
  setFilters: fn(),
  setFiltersModified: fn(),
};

export const ListPageRadioGroupStory: Story = {
  args: {
    filter: mockFilter,
    listState: mockListState,
    listActions: mockListActions,
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    // Add interactions here for testing
  },
};
