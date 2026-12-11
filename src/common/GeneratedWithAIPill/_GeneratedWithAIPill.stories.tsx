import { StoryObj } from '@storybook/react';
import { disableControls, SbDecorator } from '@test-utils/get-storybook-decorator';
import { GeneratedWithAIPill } from './GeneratedWithAIPill';

export default {
  ...SbDecorator({
    title: 'BuildingBlocks/GeneratedWithAIPill',
    component: GeneratedWithAIPill,
    extra: {
      ...disableControls(['']),
    },
  }),
};

type Story = StoryObj<typeof GeneratedWithAIPill>;

export const GeneratedWithAIPillStory: Story = {
  args: {},
};

export const Contain: Story = {
  args: { text: 'Proposed by us', contain: true },
};
