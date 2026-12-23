import styles from '../ReviewCard.module.scss';
import headerStyles from '../ReviewCardHeader/ReviewCardHeader.module.scss';
import replyStyles from '../ReviewCardReplies/ReviewCardReply.module.scss';
import { expectClassicPaint } from '@test-utils/storybook-preset-styles';
import { expect, waitFor, within } from 'storybook/test';
import { mockReviewWithAuthoredReply, Story } from './_ReviewCard.default';
import { withReplyPermission } from './reply-permission-fixture';

export default {};
/**
 * GST-25, GST-80: the card with 24 px corners and the soft shadow, the owner's reply as a tinted bubble, and
 * Edit / Delete as quiet icon-only buttons at the end of the reply's header row.
 */
export const QuietReplyActions: Story = {
  args: {
    item: mockReviewWithAuthoredReply,
    theme: 'default',
  },
  decorators: [withReplyPermission],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const edit = await waitFor(() => canvas.getByTestId('review-card-reply-edit-button'), { timeout: 5000 });
    await expect(edit).toBeVisible();
    await expect([getComputedStyle(edit).width, getComputedStyle(edit).borderRadius]).toEqual(['32px', '50%']);
    await expect(canvas.getByTestId('review-card-reply-delete-button')).toBeInTheDocument();
    // the icon buttons carry the labels as their accessible names
    await expect(canvas.queryByText('Edit reply')).not.toBeInTheDocument();

    const reply = canvasElement.querySelector<HTMLElement>(`.${replyStyles.reply}`)!;
    const bubble = getComputedStyle(reply.querySelector(`.${replyStyles.replyMessage}`)!);
    await expect([bubble.borderRadius, bubble.borderLeftWidth]).toEqual(['12px', '0px']);
    await expect(bubble.backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
    const card = canvasElement.querySelector<HTMLElement>(`.${styles.card}`)!;
    await expect(getComputedStyle(card).borderRadius).toBe('24px');
    await expectClassicPaint(canvasElement.querySelector<HTMLElement>(`.${headerStyles.header}`)!, 'header');
    // the actions' icons load after the text
    await waitFor(() => expect(reply.querySelectorAll('button svg')).toHaveLength(2));
    await expectClassicPaint(reply, 'reply');
    edit.focus();
    await expectClassicPaint(edit, 'focused action');
  },
};
