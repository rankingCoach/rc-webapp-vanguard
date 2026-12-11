/** The comment fields the view reads (rc-webapp: swagger Facebook/Instagram/Linkedin/X comments). */
export type CommentItemComment = {
  externalId?: string | null;
  socialMediaEntityParentId?: number | null;
  socialMediaSourceType?: string | null;
  from?: { id?: string | null; name?: string | null } | null;
  message?: string | null;
  createdTime?: string | null;
  isHidden?: boolean | null;
  nestedComments?: { elements?: CommentItemComment[] | null } | null;
  /** Facebook */
  viewerReaction?: string | null;
  /** Facebook */
  canHide?: boolean | null;
  /** Facebook */
  application?: { name?: string | null } | null;
  /** Linkedin, X */
  isCommentByPostAuthor?: boolean | null;
};

/** rc-webapp: the `*CommentSocialMediaSourceType` swagger consts. */
export const CommentItemSourceType = {
  FACEBOOK: 'FACEBOOK',
  INSTAGRAM: 'INSTAGRAM',
  LINKEDIN: 'LINKEDIN',
  X: 'X',
} as const;

/** rc-webapp: swagger `FacebookCommentViewerReaction.NONE`. */
export const COMMENT_ITEM_NO_REACTION = 'NONE';

/** The connected pages (rc-webapp: `useListingServicesSettings()`). */
export type CommentItemServices = {
  facebook?: { pageExternalId?: string | null; pageProfilePictureUrl?: string | null; connectedPage?: string | null } | null;
  instagram?: { pageExternalId?: string | null; pageProfilePictureUrl?: string | null; name?: string | null } | null;
  linkedIn?: { pageExternalId?: string | null; pageProfilePictureUrl?: string | null; pageName?: string | null } | null;
  x?: { pageExternalId?: string | null; profilePictureUrl?: string | null; pageName?: string | null } | null;
  isFbConnected?: boolean;
  isInstagramConnected?: boolean;
  isLinkedInConnected?: boolean;
  isXConnected?: boolean;
};

/** The running requests (rc-webapp: `state.EngagementPostsList`); `commentExternalId` names the comment they act on. */
export type CommentItemPending = {
  isAddingReaction?: boolean;
  isDeletingReaction?: boolean;
  isHidingComment?: boolean;
  isDeletingComment?: boolean;
  isAddingReply?: boolean;
  commentExternalId?: string | null;
};

/** The reply the view asks the host to post. */
export type CommentItemReplyContext = {
  comment?: CommentItemComment;
  /** The connected page the reply is posted as. */
  from: { name?: string; id?: string };
};

/** Rejection code that asks the host to show its AI budget dialog. */
export const COMMENT_ITEM_AI_BUDGET_EXCEEDED = 'AI_BUDGET_EXCEEDED';
