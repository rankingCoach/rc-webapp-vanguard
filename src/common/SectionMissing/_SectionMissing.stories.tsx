import { SectionMissing } from '@common/SectionMissing/SectionMissing';
import { SurfaceCard } from '@common/SurfaceCard/SurfaceCard';
import { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { VanguardEnvironmentProvider } from '@vanguard/VanguardEnvironment/VanguardEnvironment';
import { AlignLeft, Tag } from 'lucide-react';
import React from 'react';
import { expect, within } from 'storybook/test';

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

/** The business profile's short description, empty: what the page passes (a shimmer 48 px button, two sentences). */
const descriptionArgs = {
  testId: 'business-profile-short-description',
  icon: AlignLeft,
  title: 'Your brief description is missing',
  description: [
    'We recommend adding a description.',
    'This will help customers find out valuable information about your business',
  ],
  buttonText: 'Add description',
  buttonCallback: () => undefined,
};

/** The parent is an unpadded SurfaceCard with the block as its only child, as on the business profile. */
const inCard = (args: React.ComponentProps<typeof SectionMissing>) => (
  <div style={{ padding: 32, width: 760, boxSizing: 'border-box', alignSelf: 'flex-start' }}>
    <SurfaceCard>
      <SectionMissing {...args} />
    </SurfaceCard>
  </div>
);

/**
 * Design language on: the body attribute rc-webapp's CustomerLayout sets (rc-webapp's stories use the
 * `rcDesignLanguage` toolbar global, which Vanguard's Storybook does not have).
 */
const designLanguageOn = () => {
  document.body.setAttribute('data-design-language', '');
  return () => document.body.removeAttribute('data-design-language');
};

/** Design language (P34, SWP-32): the empty block, one paragraph, the muted 40 px pill with the plus. */
export const DesignLanguage: Story = {
  beforeEach: designLanguageOn,
  args: descriptionArgs,
  render: inCard,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const block = await canvas.findByTestId('business-profile-short-description');
    await expect(getComputedStyle(block).paddingTop).toBe('32px');
    await expect(within(block).getByTestId('business-profile-short-description-icon')).toBeVisible();
    // the two sentences read as one paragraph
    await expect(within(block).getByText(/We recommend adding a description\. This will help customers/)).toBeVisible();
    const button = canvas.getByTestId('business-profile-short-description-button');
    const buttonElement = button.tagName === 'BUTTON' ? button : (button.querySelector('button') as HTMLElement);
    await expect(getComputedStyle(buttonElement).height).toBe('40px');
  },
};

/** Design language, read-only (a sub-user without the right): the permission notice in the button's place. */
export const DesignLanguageReadOnly: Story = {
  beforeEach: designLanguageOn,
  decorators: [
    (Story) => (
      <VanguardEnvironmentProvider value={{ rights: { manageBusinessSettings: false } }}>
        <Story />
      </VanguardEnvironmentProvider>
    ),
  ],
  args: {
    testId: 'categories-missing',
    icon: Tag,
    title: 'Add your business categories',
    description: ['Categories help customers find you.'],
    buttonText: 'Add your business categories',
    buttonCallback: () => undefined,
    readOnly: true,
  },
  render: inCard,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByTestId('permission-notice')).toBeVisible();
    await expect(canvas.queryByTestId('categories-missing-button')).toBeNull();
  },
};

/** Design language off: the yellow box as today. */
export const DesignLanguageOff: Story = {
  args: descriptionArgs,
  render: inCard,
  play: async ({ canvasElement }) => {
    const block = await within(canvasElement).findByTestId('business-profile-short-description');
    await expect(block.className).toContain('BusinessProfileSectionMissing-container');
  },
};

export const LegacyCardDuringLookSwitch: Story = {
  args: descriptionArgs,
  render: inCard,
  beforeEach: () => {
    const restoreTheme = withoutStorybookTheme();
    const previousLook = document.body.getAttribute('data-design-language');
    document.body.removeAttribute('data-design-language');
    return () => {
      if (previousLook !== null) document.body.setAttribute('data-design-language', previousLook);
      restoreTheme();
    };
  },
  play: ({ canvasElement }) => {
    const card = within(canvasElement).getByTestId(descriptionArgs.testId);
    const title = within(card).getByText(descriptionArgs.title);
    const paint = readPresetStyles(() => [getComputedStyle(card).backgroundColor, getComputedStyle(title).color]);
    expect.soft(paint.defaultLookLight[0]).not.toBe('rgba(0, 0, 0, 0)');
    expect.soft(paint.defaultLookDark[0]).not.toBe('rgba(0, 0, 0, 0)');
    expect.soft(paint.defaultLookLight[1]).toBe('rgb(154, 88, 6)');
    expect(paint.defaultLookDark[1]).toBe('rgb(239, 135, 0)');
  },
};
