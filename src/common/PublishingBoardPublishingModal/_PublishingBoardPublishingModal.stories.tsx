import type { Meta, StoryObj } from '@storybook/react';
import { expectClassicPaint, useLook } from '@test-utils/storybook-preset-styles';
import { expect, waitFor, within } from 'storybook/test';
import { PublishingBoardPublishingModal } from './PublishingBoardPublishingModal';

const meta = {
  title: 'Vanguard/Common/PublishingBoardPublishingModal',
  component: PublishingBoardPublishingModal,
  args: {
    title: 'Publishing channels',
    message: 'We are sending your data to the directories. This takes a moment.',
  },
} satisfies Meta<typeof PublishingBoardPublishingModal>;
export default meta;
type Story = StoryObj<typeof meta>;

/** The standard loading dialog with its animated picture and no way to close it. */
export const Classic: Story = {
  play: async ({ canvasElement, args }) => {
    const dialog = within(canvasElement).getByTestId('publishing-progress-dialog');
    const panel = within(dialog);
    await expect(panel.getByText(args.title)).toBeVisible();
    await expect(panel.getByText(args.message)).toBeVisible();
    const image = panel.getByAltText('loading...') as HTMLImageElement;
    await waitFor(() => expect(image.naturalWidth).toBeGreaterThan(0));
    await expect(panel.queryByRole('button')).not.toBeInTheDocument();
    await expectClassicPaint(dialog, 'dialog');
  },
};

export const Dark: Story = { ...Classic, globals: { theme: 'dark' } };

/** The default look draws a ring instead of the picture. */
export const DefaultLook: Story = {
  beforeEach: useLook('default'),
  play: async ({ canvasElement, args }) => {
    const panel = within(within(canvasElement).getByTestId('publishing-progress-dialog'));
    await expect(panel.getByText(args.message)).toBeVisible();
    const ring = panel.getByAltText('loading...').parentElement!;
    await expect(getComputedStyle(ring).borderTopWidth).not.toBe('0px');
  },
};
