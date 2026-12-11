import { StoryObj } from '@storybook/react';
import { disableControls, SbDecorator } from '@test-utils/get-storybook-decorator';
import React from 'react';
import { expect, fn, screen, userEvent, within } from 'storybook/test';
import { SearchInputLoader, SearchInputLoaderProps } from './SearchInputLoader';

export default {
  ...SbDecorator({
    title: 'BuildingBlocks/SearchInput/SearchInputLoader',
    component: SearchInputLoader,
    extra: {
      ...disableControls(['']),
    },
  }),
};

/**
 * We create the story type referencing its component
 */
type Story = StoryObj<typeof SearchInputLoader>;

export const SearchInputLoaderStory: Story = {
  args: {},
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
  },
};
