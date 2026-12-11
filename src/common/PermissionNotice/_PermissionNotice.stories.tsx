import { SurfaceCard } from '@common/SurfaceCard/SurfaceCard';
import { StoryObj } from '@storybook/react';
import { disableControls, SbDecorator } from '@test-utils/get-storybook-decorator';
import { VanguardEnvironmentProvider } from '@vanguard/VanguardEnvironment/VanguardEnvironment';
import React from 'react';
import { expect, waitFor, within } from 'storybook/test';
import { PermissionNotice } from './PermissionNotice';
import groundStyles from './PermissionNotice.stories.module.scss';

export default {
  ...SbDecorator({
    title: 'BuildingBlocks/PermissionNotice/PermissionNotice',
    component: PermissionNotice,
    extra: {
      ...disableControls(['']),
    },
  }),
};

type Story = StoryObj<typeof PermissionNotice>;

/**
 * Design language on: the body attribute rc-webapp's CustomerLayout sets (rc-webapp's stories use the
 * `rcDesignLanguage` toolbar global, which Vanguard's Storybook does not have). Rights come from the environment.
 */
const withDesignLanguage = (rights: Record<string, boolean> | undefined): Partial<Story> => ({
  beforeEach: () => {
    document.body.setAttribute('data-design-language', '');
    return () => document.body.removeAttribute('data-design-language');
  },
  decorators: [
    (Story) => (
      <VanguardEnvironmentProvider value={{ rights }}>
        <Story />
      </VanguardEnvironmentProvider>
    ),
  ],
});

const readsAsNotice = async (canvasElement: HTMLElement) => {
  const notice = await within(canvasElement).findByTestId('permission-notice');
  const style = getComputedStyle(notice);
  // one element on the ground's notice tokens: no yellow wash, left-aligned, at most 500 px
  await expect(style.textAlign).toBe('left');
  await expect(style.maxWidth).toBe('500px');
  await expect(notice.querySelector('svg')?.getAttribute('width')).toBe('18');
  return notice;
};

export const Default: Story = {
  name: 'Default Permission Notice',
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getByText(/You don't have permission/i)).toBeVisible(), { timeout: 5000 });
  },
};

/** Classic look: Vanguard's warn InfoBox. */
export const Classic: Story = {
  render: () => (
    <div style={{ padding: 32, width: 560, alignSelf: 'flex-start' }}>
      <PermissionNotice />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByTestId('info-box-content')).toBeVisible();
  },
};

/** Design language, in a card: the tinted notice with a lock (P37, SWP-36). */
export const DesignLanguageInCard: Story = {
  ...withDesignLanguage({ manageReputation: false }),
  render: () => (
    <div style={{ padding: 32, width: 560, alignSelf: 'flex-start' }}>
      <SurfaceCard padded>
        <div className={groundStyles.card}>
          <PermissionNotice />
        </div>
      </SurfaceCard>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const notice = await readsAsNotice(canvasElement);
    await expect(getComputedStyle(notice).borderRadius).toBe('12px');
  },
};

/** Design language, on the cloud: the same element is the glass strip (the projects page). */
export const DesignLanguageOnCloud: Story = {
  ...withDesignLanguage({ manageReputation: false }),
  render: () => (
    <div className={groundStyles.cloud} style={{ padding: 32, width: 560, alignSelf: 'flex-start' }}>
      <PermissionNotice />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const notice = await readsAsNotice(canvasElement);
    await expect(getComputedStyle(notice).borderRadius).toBe('24px');
  },
};

/** Design language with a caller's sentence (StatusInfo, the boosts empty state). */
export const DesignLanguageCustomDescription: Story = {
  ...withDesignLanguage({ manageAds: false }),
  args: { description: "You don't have permission to manage ads. Ask your admin for access." },
  render: (args) => (
    <div style={{ padding: 32, width: 560, alignSelf: 'flex-start' }}>
      <SurfaceCard padded>
        <div className={groundStyles.card}>
          <PermissionNotice {...args} />
        </div>
      </SurfaceCard>
    </div>
  ),
  play: async ({ canvasElement }) => {
    await readsAsNotice(canvasElement);
    await expect(within(canvasElement).getByText(/manage ads/i)).toBeVisible();
  },
};

/** Design language before the rights arrive: nothing, so the notice never flashes for a user who may act. */
export const DesignLanguageRightsUnknown: Story = {
  ...withDesignLanguage(undefined),
  tags: ['renders-nothing'],
  render: () => (
    <div style={{ padding: 32, width: 560, alignSelf: 'flex-start' }}>
      <PermissionNotice />
    </div>
  ),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByTestId('permission-notice')).toBeNull();
    await expect(within(canvasElement).queryByText(/You don't have permission/i)).toBeNull();
  },
};
