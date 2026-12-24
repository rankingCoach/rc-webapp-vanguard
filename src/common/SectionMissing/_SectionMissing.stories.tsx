import { SectionMissing } from '@common/SectionMissing/SectionMissing';
import { SurfaceCard } from '@common/SurfaceCard/SurfaceCard';
import { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { expectClassicPaint, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { VanguardEnvironmentProvider } from '@vanguard/VanguardEnvironment/VanguardEnvironment';
import { AlignLeft, Tag } from 'lucide-react';
import React from 'react';
import { expect, waitFor, within } from 'storybook/test';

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
    buttonCallback: () => {},
  },
  // outside a SurfaceCard, which tints the button inside it under the empty attribute
  play: async ({ canvasElement }) => {
    const block = await within(canvasElement).findByTestId('section-missing-default');
    await waitFor(() => expect(within(block).getByRole('button').querySelector('svg')).not.toBeNull());
    await expectClassicPaint(block, 'with a button');
  },
};

const withoutRight = (Story: React.ComponentType) => (
  <VanguardEnvironmentProvider value={{ rights: { manageBusinessSettings: false } }}>
    <Story />
  </VanguardEnvironmentProvider>
);

/** Read-only (a sub-user without the right): the permission notice in the button's place. */
export const _SectionMissingReadOnly: Story = {
  decorators: [withoutRight],
  args: {
    testId: 'categories-missing',
    icon: Tag,
    title: 'Your categories are missing',
    description: ['Categories help customers find you.'],
    buttonText: 'Add your business categories',
    buttonCallback: () => undefined,
    readOnly: true,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByTestId('permission-notice')).toBeVisible();
    await expect(canvas.queryByTestId('categories-missing-button')).toBeNull();
    await expectClassicPaint(canvas.getByTestId('categories-missing'), 'read-only');
  },
};

/**
 * The business profile's short description, empty, in an unpadded SurfaceCard as on that page: the empty block, two
 * sentences in one paragraph, the muted 40 px pill with the plus (P34, SWP-32).
 */
export const InCard: Story = {
  args: {
    testId: 'business-profile-short-description',
    icon: AlignLeft,
    title: 'Your brief description is missing',
    description: [
      'We recommend adding a description.',
      'This will help customers find out valuable information about your business',
    ],
    buttonText: 'Add description',
    buttonCallback: () => undefined,
  },
  render: (args) => (
    <div style={{ padding: 32, width: 760, boxSizing: 'border-box', alignSelf: 'flex-start' }}>
      <SurfaceCard>
        <SectionMissing {...args} />
      </SurfaceCard>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const block = await canvas.findByTestId('business-profile-short-description');
    await expect(getComputedStyle(block).paddingTop).toBe('32px');
    const disc = getComputedStyle(within(block).getByTestId('business-profile-short-description-icon'));
    await expect([disc.width, disc.height, disc.borderRadius]).toEqual(['64px', '64px', '50%']);
    await expect(disc.backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
    // the two sentences read as one paragraph
    await expect(within(block).getByText(/We recommend adding a description\. This will help customers/)).toBeVisible();
    const button = canvas.getByRole('button', { name: 'Add description' });
    await expect(getComputedStyle(button).height).toBe('40px');
    // the plus loads after the button
    await waitFor(() => expect(button.querySelector('svg')).not.toBeNull());
  },
};

/** Without a host theme classic still has the disc, the text colours and the tile of the notice. */
export const WithoutHostTheme: Story = {
  ..._SectionMissingReadOnly,
  beforeEach: withoutStorybookTheme,
};
