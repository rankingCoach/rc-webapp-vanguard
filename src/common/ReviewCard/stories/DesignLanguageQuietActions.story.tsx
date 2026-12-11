import { expect, waitFor, within } from 'storybook/test';
import { mockReviewWithAuthoredReply, Story } from './_ReviewCard.default';
import { withReplyPermission } from './reply-permission-fixture';

export default {};
/**
 * Design language (GST-25, GST-80): the card on the cloud with the card shadow, the owner's reply as a tinted block,
 * and Edit / Delete as quiet icon-only buttons at the end of the reply's header row (no labelled buttons below).
 */
export const DesignLanguageQuietActions: Story = {
  args: {
    item: mockReviewWithAuthoredReply,
    theme: 'default',
  },
  decorators: [withReplyPermission],
  beforeEach: () => {
    document.body.setAttribute('data-design-language', '');
    return () => document.body.removeAttribute('data-design-language');
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getByTestId('review-card-reply-edit-button')).toBeVisible(), { timeout: 5000 });
    await expect(canvas.getByTestId('review-card-reply-delete-button')).toBeInTheDocument();
    // the labelled buttons are gone; the icon buttons carry the labels as their accessible names
    await expect(canvas.queryByText('Edit reply')).not.toBeInTheDocument();
  },
};
