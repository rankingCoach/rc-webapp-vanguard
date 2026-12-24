import { SurfaceCard } from '@common/SurfaceCard/SurfaceCard';
import { StoryObj } from '@storybook/react';
import { disableControls, SbDecorator } from '@test-utils/get-storybook-decorator';
import { expectClassicPaint } from '@test-utils/storybook-preset-styles';
import { VanguardEnvironmentProvider } from '@vanguard/VanguardEnvironment/VanguardEnvironment';
import React from 'react';
import { expect, within } from 'storybook/test';
import { PermissionNotice } from './PermissionNotice';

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

/** Rights come from the environment; a frame of 560 px like the pages that show the notice. */
const withRights =
  (rights: Record<string, boolean> | undefined, rightsLoading = false) =>
  (Story: React.ComponentType) => (
    <VanguardEnvironmentProvider value={{ rights, rightsLoading }}>
      <div style={{ padding: 32, width: 560, alignSelf: 'flex-start' }}>
        <Story />
      </div>
    </VanguardEnvironmentProvider>
  );

/** The quiet grey notice with a lock (P37, SWP-36), the same on the page and in a card. */
const readsAsNotice: Story['play'] = async ({ canvasElement }) => {
  const notice = await within(canvasElement).findByTestId('permission-notice');
  const style = getComputedStyle(notice);
  await expect([style.textAlign, style.maxWidth, style.borderRadius, style.boxShadow]).toEqual([
    'left',
    '500px',
    '12px',
    'none',
  ]);
  await expect(style.backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
  await expect(notice.querySelector('svg')?.getAttribute('width')).toBe('18');
  await expectClassicPaint(notice, 'notice');
};

export const Default: Story = {
  name: 'Default Permission Notice',
  decorators: [withRights({ manageReputation: false })],
  play: readsAsNotice,
};

export const InCard: Story = {
  decorators: [withRights({ manageReputation: false })],
  render: (args) => (
    <SurfaceCard padded>
      <PermissionNotice {...args} />
    </SurfaceCard>
  ),
  play: readsAsNotice,
};

/** With a caller's sentence (StatusInfo, the boosts empty state). */
export const CustomDescription: Story = {
  ...InCard,
  args: { description: "You don't have permission to manage ads. Ask your admin for access." },
};

/** While the host loads the rights: nothing, so the notice never flashes for a user who may act. */
export const RightsLoading: Story = {
  decorators: [withRights(undefined, true)],
  tags: ['renders-nothing'],
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByTestId('permission-notice')).toBeNull();
    await expect(within(canvasElement).queryByText(/You don't have permission/i)).toBeNull();
  },
};
