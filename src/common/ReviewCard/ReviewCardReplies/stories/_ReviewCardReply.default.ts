import type { StoryObj } from '@storybook/react';
import type { ReviewCardReplyItem } from '../../ReviewCard.types';
import type { ReviewCardReply } from '../ReviewCardReply';

export type Story = StoryObj<typeof ReviewCardReply>;

export const createMockReply = (overrides: Partial<ReviewCardReplyItem> = {}): ReviewCardReplyItem => ({
  text: 'Thank you for your feedback! We appreciate your review and are glad you enjoyed your experience.',
  author: { name: 'John Doe' },
  isAIGenerated: false,
  canDelete: true,
  canEdit: true,
  publishingStatus: 'PUBLISHED',
  changeHistory: { createdTime: '2023-10-01 10:00:00', modifiedTime: '2023-10-01 10:00:00' },
  ...overrides,
});

export const mockCallbacks = {
  onEditButtonCallback: () => {},
  onDeleteButtonCallback: () => {},
};
