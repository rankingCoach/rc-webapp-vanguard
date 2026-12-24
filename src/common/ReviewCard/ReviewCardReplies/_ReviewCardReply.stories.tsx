import { StoryObj } from '@storybook/react';
import { ReviewCardReply } from './ReviewCardReply';
import { AIDraft as _AIDraft } from './stories/AIDraft.story';
import { AIPublished as _AIPublished } from './stories/AIPublished.story';
import { AIPublishingError as _AIPublishingError } from './stories/AIPublishingError.story';
import { Default as _Default } from './stories/Default.story';
import { HumanReplyNoAuthor as _HumanReplyNoAuthor } from './stories/HumanReplyNoAuthor.story';
import { HumanReplyNoPermissions as _HumanReplyNoPermissions } from './stories/HumanReplyNoPermissions.story';
import { NarrowCard as _NarrowCard } from './stories/NarrowCard.story';

type Story = StoryObj<typeof ReviewCardReply>;

export default {
  title: 'BuildingBlocks/ReviewCardReply',
  component: ReviewCardReply,
};

export const Default: Story = { ..._Default };
export const AIDraft: Story = { ..._AIDraft };
export const AIPublished: Story = { ..._AIPublished };
export const AIPublishingError: Story = { ..._AIPublishingError };
export const HumanReplyNoPermissions: Story = { ..._HumanReplyNoPermissions };
export const HumanReplyNoAuthor: Story = { ..._HumanReplyNoAuthor };
export const NarrowCard: Story = { ..._NarrowCard };
