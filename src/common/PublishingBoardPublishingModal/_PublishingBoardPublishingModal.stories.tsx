import type { Meta, StoryObj } from '@storybook/react';
import { expect, waitFor, within } from 'storybook/test';

import { PublishingBoardPublishingModal } from './PublishingBoardPublishingModal';

const meta = {
  title: 'Vanguard/Common/PublishingBoardPublishingModal',
  component: PublishingBoardPublishingModal,
  args: {
    title: 'Publishing channels',
    message: 'We are sending your data to the directories. This takes a moment.',
    loadingLabel: 'Publishing',
  },
} satisfies Meta<typeof PublishingBoardPublishingModal>;
export default meta;
type Story = StoryObj<typeof meta>;

const setLook = (designLanguage: boolean) => () => {
  const { body } = document;
  const previous = body.getAttribute('data-design-language');
  if (designLanguage) body.setAttribute('data-design-language', 'designLanguage');
  else body.removeAttribute('data-design-language');
  return () => {
    if (previous === null) body.removeAttribute('data-design-language');
    else body.setAttribute('data-design-language', previous);
  };
};

export const Classic: Story = {
  beforeEach: setLook(false),
  play: async ({ canvasElement, args }) => {
    const panel = within(within(canvasElement).getByTestId('publishing-progress-dialog'));
    await expect(panel.getByText(args.title)).toBeVisible();
    await expect(panel.getByText(args.message)).toBeVisible();
    const image = panel.getByRole('img', { name: args.loadingLabel }) as HTMLImageElement;
    await waitFor(() => expect(image.naturalWidth).toBeGreaterThan(0));
    await expect(panel.queryByRole('button')).not.toBeInTheDocument();
  },
};

export const DesignLanguage: Story = {
  beforeEach: setLook(true),
  play: async ({ canvasElement, args }) => {
    const panel = within(canvasElement).getByTestId('publishing-progress-dialog');
    await expect(within(panel).getByText(args.title)).toBeVisible();
    await expect(within(panel).getByText(args.message)).toBeVisible();
    const ring = within(panel).getByAltText('loading...').parentElement!;
    expect(ring).toBeVisible();
    // the shared loading dialog keeps its animated picture outside the default look
    expect(getComputedStyle(ring).borderTopWidth).toBe('0px');
    expect(within(panel).queryByRole('button')).not.toBeInTheDocument();
  },
};
