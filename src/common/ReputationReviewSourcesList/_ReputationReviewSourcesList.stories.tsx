import type { Meta, StoryObj } from '@storybook/react';
import { expectClassicPaint } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';

import { ReputationReviewSourcesList } from './ReputationReviewSourcesList';

const meta = {
  title: 'Vanguard/Common/ReputationReviewSourcesList',
  component: ReputationReviewSourcesList,
  args: {
    groups: [{ id: 'main', title: 'Review providers', items: [<p key="google">Google</p>, <p key="facebook">Facebook</p>] }],
  },
} satisfies Meta<typeof ReputationReviewSourcesList>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Panel: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Review providers')).toBeVisible();
    await expect(canvas.getByText('Google')).toBeVisible();
    await expect(canvas.queryByTestId('ReputationReviewSources_SourceCard')).not.toBeInTheDocument();
  },
};

export const SourceCards: Story = {
  args: { layout: 'cards' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Review providers')).toBeVisible();
    const cards = canvas.getAllByTestId('ReputationReviewSources_SourceCard');
    await expect(cards).toHaveLength(2);
    await expect(cards[0]).toHaveStyle({ borderTopLeftRadius: '24px' });
    await expect(cards[0].parentElement).toHaveStyle({ gap: '16px', alignItems: 'start' });
    await expectClassicPaint(canvasElement, 'cards');
  },
};
