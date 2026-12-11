import { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { SectionMissing } from '@common/SectionMissing/SectionMissing';

export default {
  ...SbDecorator({
    title: 'common/SectionMissing',
    component: SectionMissing,
  }),
};

type Story = StoryObj<typeof SectionMissing>;

export const _SectionMissingDefault: Story = {
  args: {
    testId: 'section-missing-default',
    title: 'No opening hours yet',
    description: 'Add your opening hours so customers know when to visit.',
    buttonText: 'Add opening hours',
    buttonCallback: () => {
    },
  },
};

/** Read-only (a sub-user without the right): the permission notice in the button's place. */
export const _SectionMissingReadOnly: Story = {
  args: {
    testId: 'categories-missing',
    title: 'Your categories are missing',
    description: ['Categories help customers find you.'],
    buttonText: 'Add your business categories',
    buttonCallback: () => undefined,
    readOnly: true,
  },
};
