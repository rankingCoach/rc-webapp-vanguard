export interface ReviewCardReplyItem {
  externalId?: string | null;
  text?: string | null;
  author?: { name?: string | null } | null;
  isAIGenerated?: boolean;
  canDelete?: boolean;
  canEdit?: boolean;
  /** Publishing status supplied by the directory adapter. */
  publishingStatus?: string | null;
  changeHistory?: { createdTime?: string | null; modifiedTime?: string | null } | null;
}

export interface ReviewCardItem {
  author: string;
  directoryName: string;
  avatarIcon: string;
  date: string;
  rating?: number;
  recommendation?: 'positive' | 'negative';
  message?: string;
  replies?: readonly ReviewCardReplyItem[] | null;
}

export interface ReviewCardReplyFormContext {
  mode: 'publish' | 'edit' | 'confirmSuggestion';
  proposedReply: string | undefined;
  replyExternalId: string | undefined;
  repliesCount: number;
  autoOpen: boolean;
  actionFinished: () => void;
  onFormVisibilityChange: ((event?: { isVisible: boolean }) => void) | undefined;
}
