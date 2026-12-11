import { IconNames } from '@vanguard/Icon';
import { StatusBadgeStatus } from '@vanguard/StatusBadge';
import type { ReviewCardReplyItem } from './ReviewCard.types';

type ReplyState = {
  text: string;
  iconName: IconNames;
  fillColor: string;
  color: string;
  pillText?: string;
  pillVariant?: StatusBadgeStatus;
  hasDate?: boolean;
  shouldHideReply?: boolean;
};

export const getReplyState = (reply: ReviewCardReplyItem): ReplyState => {
  const { isAIGenerated, publishingStatus, author } = reply;

  switch (true) {
    case isAIGenerated:
      if (publishingStatus === 'DRAFT')
        return {
          text: 'Suggested reply',
          iconName: IconNames.ai,
          fillColor: '--a1300',
          color: '--n000',
          pillVariant: 'ai',
          pillText: 'Draft',
          shouldHideReply: true,
        };
      return {
        text: "Assistant's reply",
        iconName: IconNames.ai,
        fillColor: '--a1300',
        color: '--n000',
        hasDate: true,
      };
    case !isAIGenerated:
      return {
        text: author?.name ?? 'Your reply',
        iconName: IconNames.message,
        fillColor: '--s400',
        color: '--n000',
        hasDate: true,
      };
    default:
      return {
        text: author?.name ?? 'Your reply',
        iconName: IconNames.message,
        fillColor: '--s400',
        color: '--n000',
        hasDate: true,
      };
  }
};
