import { SurfaceCard } from '@common/SurfaceCard/SurfaceCard';
import { StoryObj } from '@storybook/react';
import { disableControls, SbDecorator } from '@test-utils/get-storybook-decorator';
import React from 'react';
import { expect, waitFor, within } from 'storybook/test';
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

export const Default: Story = {
  name: 'Default Permission Notice',
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getByText(/You don't have permission/i)).toBeVisible(), { timeout: 5000 });
  },
};

/** The notice inside a card: the warn InfoBox, no design-language notice. */
export const InCard: Story = {
  render: () => (
    <div style={{ padding: 32, width: 560, alignSelf: 'flex-start' }}>
      <SurfaceCard padded>
        <PermissionNotice />
      </SurfaceCard>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByTestId('info-box-content')).toBeVisible();
    await expect(canvas.queryByTestId('permission-notice')).toBeNull();
  },
};
