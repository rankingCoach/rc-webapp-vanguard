import { StoryObj } from '@storybook/react';
import { MockReview } from '../mock-review';
import { ReviewCard } from '../ReviewCard';
import type { ReviewCardItem } from '../ReviewCard.types';

export type Story = StoryObj<typeof ReviewCard>;

export const mockReview: ReviewCardItem = MockReview;

export const mockReviewLowRating: ReviewCardItem = {
  ...mockReview,
  rating: 2,
  message: 'This place was terrible. Poor service and dirty.',
};

export const mockReviewNeutral: ReviewCardItem = {
  ...mockReview,
  rating: 3,
  message: 'It was okay, nothing special.',
};

export const mockReviewNoRating: ReviewCardItem = {
  ...mockReview,
  rating: undefined,
  recommendation: 'positive' as const,
  message: 'Great place to visit!',
};

export const mockReviewWithReplies: ReviewCardItem = {
  ...mockReview,
  replies: [
    {
      text: 'Thank you for your feedback!',
      publishingStatus: 'PUBLISHED' as const,
      isAIGenerated: false,
      externalId: 'reply1',
    },
  ],
};

/** A human reply carrying the business's own name — the compact theme must show "Your reply" instead (owner 2026-10-26). */
export const mockReviewWithAuthoredReply: ReviewCardItem = {
  ...mockReview,
  replies: [
    {
      text: 'Thank you so much for your kind words!',
      publishingStatus: 'PUBLISHED' as const,
      isAIGenerated: false,
      author: { name: 'Example Dental Practice' },
      externalId: 'reply1',
      canEdit: true,
      canDelete: true,
    },
  ],
};
