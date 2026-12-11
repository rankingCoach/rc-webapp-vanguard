import { StoryObj } from '@storybook/react';
import { IconNames, IconSize } from '@vanguard/Icon';
import { expect, waitFor, within } from 'storybook/test';
import { IconBadge } from './IconBadge';

export default {
  title: 'BuildingBlocks/IconBadge',
  component: IconBadge,
};

type Story = StoryObj<typeof IconBadge>;

export const IconContainerStory: Story = {
  args: { iconName: IconNames.audioMicrophone },
};

/** Colour, size and corner radius variants side by side. */
export const Variants: Story = {
  render: () => (
    <div style={{ display: 'flex', gap: 16, alignItems: 'center' }} data-testid="icon-badge-variants">
      <IconBadge iconName={IconNames.audioMicrophone} />
      <IconBadge iconName={IconNames.edit} backgroundColor="var(--product-color400)" />
      <IconBadge iconName={IconNames.search} backgroundColor="var(--fn-bg-surface)" color="var(--fn-fg)" />
      <IconBadge iconName={IconNames.edit} iconSize={IconSize.large} backgroundColor="var(--product-color400)" />
      <IconBadge iconName={IconNames.edit} borderRadius="20" backgroundColor="var(--product-color400)" />
      <IconBadge iconName={IconNames.edit} borderRadius="0" backgroundColor="var(--product-color400)" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getByTestId('icon-badge-variants')).toBeVisible(), { timeout: 5000 });
  },
};
