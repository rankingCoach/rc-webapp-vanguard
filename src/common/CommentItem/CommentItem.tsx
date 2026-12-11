import { ReplyCommentItemForm } from "@common/CommentItem/ReplyCommentItemForm/ReplyCommentItemForm";
import { alignItemsCenter, dFlex, dFlexRow, gap1, pb2, pl4, pt0_5, pt2 } from "@globalStyles";
import { classNames } from "@helpers/classNames";
import { Accordion } from "@vanguard/Accordion/Accordion";
import type { AIAssistantAdjustCallback } from "@vanguard/AIAssistant/AIAssistant";
import { Avatar } from "@vanguard/Avatar/Avatar";
import { AvatarIconMap } from "@vanguard/Avatar/Avatar.enum";
import { Button, ButtonSizes, ButtonTypes } from "@vanguard/Button/Button";
import { Collapse } from "@vanguard/Collapse";
import { ComponentContainer } from "@vanguard/ComponentContainer/ComponentContainer";
import { IconSize } from "@vanguard/Icon/Icon";
import { IconNames } from "@vanguard/Icon/IconNames";
import { Render } from "@vanguard/Render/Render";
import { FontWeights, Text, TextTypes } from "@vanguard/Text/Text";
import React, { type ComponentType, Fragment, type ReactNode, useEffect, useState } from "react";
import {
  COMMENT_ITEM_NO_REACTION,
  type CommentItemComment,
  type CommentItemPending,
  type CommentItemReplyContext,
  type CommentItemServices,
  CommentItemSourceType,
} from "./CommentItem.types";

export * from "./CommentItem.types";

export type SocialMediaCommentType = CommentItemComment;

export interface CommentItemProps {
  comment: SocialMediaCommentType;
  commentLevel?: number;
  replyOptionAvailable?: boolean;
  deleteOptionAvailable?: boolean;
  showReplies?: boolean;
  mostRecent?: boolean;
  services?: CommentItemServices;
  pending?: CommentItemPending;
  onReact?: (comment: SocialMediaCommentType) => Promise<unknown>;
  onUnreact?: (comment: SocialMediaCommentType) => Promise<unknown>;
  onHide?: (comment: SocialMediaCommentType, toBeHidden: boolean) => Promise<unknown>;
  onDelete?: (comment: SocialMediaCommentType) => Promise<unknown>;
  onReply?: (text: string, context: CommentItemReplyContext) => Promise<unknown>;
  onGenerateReply?: (comment?: SocialMediaCommentType) => Promise<string>;
  onAiBudgetExceeded?: () => void;
  onAdjustReply: AIAssistantAdjustCallback;
  /** Wraps the action rows and the replies toggle (rc-webapp: ddd-agents `ConversationWidgetActions`). */
  ActionsWrapper?: ComponentType<{ children: ReactNode }>;
}

export const CommentItem = (props: CommentItemProps) => {
  const {
    comment,
    replyOptionAvailable = true,
    deleteOptionAvailable = true,
    commentLevel = 1,
    showReplies = true,
    mostRecent = false,
    services = {},
    pending = {},
    onReact,
    onUnreact,
    onHide,
    onDelete,
    onReply,
    onGenerateReply,
    onAiBudgetExceeded,
    onAdjustReply,
    ActionsWrapper = Fragment,
  } = props;
  const sharedProps = {
    services,
    pending,
    onReact,
    onUnreact,
    onHide,
    onDelete,
    onReply,
    onGenerateReply,
    onAiBudgetExceeded,
    onAdjustReply,
    ActionsWrapper,
  };

  const { instagram, facebook, linkedIn, x } = services;

  const { isAddingReaction, isDeletingReaction, commentExternalId, isHidingComment, isDeletingComment } = pending;
  const [isCustomerComment, setIsCustomerComment] = useState<boolean>(false);
  const [showForm, setShowForm] = useState(false);
  const [buttonColor, setButtonColor] = useState("--fn-fg-light");

  const repliesCount = comment.nestedComments?.elements?.length ?? 0;
  const firstReply = comment.nestedComments?.elements?.[0];

  const [showAllReplies, toggleShowAllReplies] = useState(false);

  useEffect(() => {
    const color =
      comment?.viewerReaction !== COMMENT_ITEM_NO_REACTION ? "--p500" : "--fn-fg-light";
    setButtonColor(color);
  }, [comment]);

  useEffect(() => {
    let pageId;

    switch (comment.socialMediaSourceType) {
      case CommentItemSourceType.FACEBOOK:
        pageId = facebook?.pageExternalId;
        break;
      case CommentItemSourceType.INSTAGRAM:
        pageId = instagram?.pageExternalId;
        break;
      case CommentItemSourceType.LINKEDIN: {
        const isAuthorComment = !!comment.isCommentByPostAuthor;
        setIsCustomerComment(isAuthorComment);
        return;
      }
      case CommentItemSourceType.X: {
        const isCommentByPostAuthor = !!comment.isCommentByPostAuthor;
        setIsCustomerComment(isCommentByPostAuthor);
        return;
      }
    }

    if (pageId === comment.from?.id) {
      setIsCustomerComment(true);
    }
  }, [facebook, instagram, linkedIn, x, comment]);

  const addLikeReaction = () => onReact?.(comment) ?? Promise.resolve();

  const deleteLikeReaction = () => onUnreact?.(comment) ?? Promise.resolve();

  const hideComment = (toBeHidden: boolean) => onHide?.(comment, toBeHidden) ?? Promise.resolve();

  const deleteComment = () => onDelete?.(comment) ?? Promise.resolve();

  const pageProfilePicture = (() => {
    switch (comment.socialMediaSourceType) {
      case CommentItemSourceType.FACEBOOK:
        return facebook?.pageProfilePictureUrl;
      case CommentItemSourceType.INSTAGRAM:
        return instagram?.pageProfilePictureUrl;
      case CommentItemSourceType.LINKEDIN:
        return linkedIn?.pageProfilePictureUrl;
      case CommentItemSourceType.X:
        return x?.profilePictureUrl;
      default:
        return undefined;
    }
  })();

  const platformLogo = (() => {
    switch (comment.socialMediaSourceType) {
      case CommentItemSourceType.FACEBOOK:
        return AvatarIconMap.facebook;
      case CommentItemSourceType.INSTAGRAM:
        return AvatarIconMap.instagram;
      case CommentItemSourceType.LINKEDIN:
        return AvatarIconMap.linkedin;
      case CommentItemSourceType.X:
        return AvatarIconMap.x;
      default:
        return undefined;
    }
  })();

  const commentLiked = (() => {
    switch (comment.socialMediaSourceType) {
      case CommentItemSourceType.FACEBOOK:
        return comment?.viewerReaction !== COMMENT_ITEM_NO_REACTION;
      case CommentItemSourceType.X:
        return false;
        break;
    }
  })();

  return (
    <ComponentContainer>
      <>
        <div className={classNames(dFlexRow, gap1, alignItemsCenter, pt2)}>
          <Render if={isCustomerComment}>
            <Avatar size={"small"} name={comment.from?.name} image={pageProfilePicture} noHover={true} />
          </Render>

          <Render if={!isCustomerComment}>
            <Avatar size={"small"} name={platformLogo} icon={platformLogo} noHover={true} />
          </Render>

          <Text type={TextTypes.textHelp} fontWeight={FontWeights.bold}>
            {comment.from?.name}
          </Text>

          <Text
            type={TextTypes.textCaption}
            replacements={{
              date: comment.createdTime,
            }}
          >
            {"Posted on %date%"}
          </Text>
        </div>

        <Text className={classNames(pl4)}>{comment.message}</Text>

        <ActionsWrapper>
          <div className={classNames(dFlex, pl4, pt0_5, gap1, pb2)}>
            <Collapse isOpen={!comment.isHidden && replyOptionAvailable && !showForm} orientation={"horizontal"}>
              <Button
                type={ButtonTypes.default}
                iconLeft={IconNames.message}
                iconColor={"--fn-fg-light"}
                color={"--fn-fg-light"}
                hoverColor={"--fn-fg-light"}
                size={ButtonSizes.medium}
                textType={TextTypes.textHelp}
                fontWeight={FontWeights.regular}
                onClick={() => {
                  setShowForm(true);
                }}
              >
                Reply
              </Button>
            </Collapse>

            <Render
              if={
                (isCustomerComment &&
                  comment.socialMediaSourceType === CommentItemSourceType.FACEBOOK &&
                  comment.canHide &&
                  comment.application?.name === "rankingCoach") ||
                (!isCustomerComment &&
                  comment.socialMediaSourceType === CommentItemSourceType.INSTAGRAM)
              }
            >
              <Button
                type={ButtonTypes.default}
                iconLeft={comment.isHidden ? IconNames.visibility : IconNames.visibilityOff}
                iconColor={"--fn-fg-light"}
                color={"--fn-fg-light"}
                hoverColor={"--fn-fg-light"}
                size={ButtonSizes.medium}
                textType={TextTypes.textHelp}
                fontWeight={FontWeights.regular}
                isLoading={isHidingComment && commentExternalId === comment.externalId}
                disabled={isHidingComment && commentExternalId === comment.externalId}
                onClick={() => {
                  if (comment.isHidden) {
                    hideComment(false).then().catch();
                  } else {
                    hideComment(true).then().catch();
                  }
                }}
              >
                {comment.isHidden ? "Unhide" : "Hide"}
              </Button>
            </Render>

            <Render
              if={
                deleteOptionAvailable &&
                (comment.socialMediaSourceType !== CommentItemSourceType.X || isCustomerComment)
              }
            >
              <Button
                type={ButtonTypes.default}
                iconLeft={IconNames.trash}
                iconColor={"--fn-fg-light"}
                color={"--fn-fg-light"}
                hoverColor={"--fn-fg-light"}
                size={ButtonSizes.medium}
                textType={TextTypes.textHelp}
                fontWeight={FontWeights.regular}
                isLoading={isDeletingComment && commentExternalId === comment.externalId}
                disabled={isDeletingComment && commentExternalId === comment.externalId}
                onClick={() => {
                  deleteComment().then().catch();
                }}
              >
                Delete comment
              </Button>
            </Render>

            <Render
              if={
                !isCustomerComment &&
                !comment.isHidden &&
                comment.socialMediaSourceType === CommentItemSourceType.FACEBOOK
              }
            >
              <Button
                type={ButtonTypes.default}
                iconLeft={IconNames.like}
                iconColor={buttonColor}
                iconFillColor={buttonColor}
                color={buttonColor}
                hoverColor={buttonColor}
                size={ButtonSizes.medium}
                textType={TextTypes.textHelp}
                fontWeight={FontWeights.regular}
                isLoading={
                  (isAddingReaction && commentExternalId === comment.externalId) ||
                  (isDeletingReaction && commentExternalId === comment.externalId)
                }
                disabled={
                  (isAddingReaction && commentExternalId === comment.externalId) ||
                  (isDeletingReaction && commentExternalId === comment.externalId)
                }
                onClick={() => {
                  if (commentLiked) {
                    deleteLikeReaction().then().catch();
                  } else {
                    addLikeReaction().then().catch();
                  }
                }}
              >
                {commentLiked ? "Liked" : "Like"}
              </Button>
            </Render>
          </div>

          <Accordion
            variant={"outlined"}
            expanded={showForm}
            accordionId="replyForm"
            disableGutters={true}
            detailsChildren={
              <div className={classNames(pl4, pb2, pt0_5)}>
                <ReplyCommentItemForm
                  comment={comment}
                  services={services}
                  pending={pending}
                  onReply={onReply}
                  onGenerateReply={onGenerateReply}
                  onAiBudgetExceeded={onAiBudgetExceeded}
                  onAdjustReply={onAdjustReply}
                  actionFinished={() => {
                    setShowForm(false);
                  }}
                  mostRecent={mostRecent}
                />
              </div>
            }
          />
        </ActionsWrapper>
      </>

      <Render if={!!repliesCount && showReplies}>
        <div className={classNames(pl4)}>
          {firstReply && (
            <CommentItem
              {...sharedProps}
              comment={firstReply}
              commentLevel={commentLevel + 1}
              mostRecent={mostRecent}
            />
          )}

          <Render if={repliesCount > 1}>
            <ActionsWrapper>
              <Accordion
                variant={"outlined"}
                disableGutters={true}
                expanded={false}
                accordionId={"test"}
                reverse={true}
                iconSize={IconSize.small}
                summaryChildren={
                  <Text
                    type={TextTypes.textHelp}
                    textTight={true}
                    fontWeight={FontWeights.medium}
                    replacements={{ repliesCount: repliesCount - 1 }}
                  >
                    {showAllReplies ? "Hide %repliesCount% replies" : "Show %repliesCount% replies"}
                  </Text>
                }
                onExpandedChange={(expanded) => {
                  toggleShowAllReplies(expanded);
                }}
                detailsChildren={
                  <>
                    {comment.nestedComments?.elements
                      ?.filter((reply, index) => {
                        return index > 0;
                      })
                      .map((reply, index) => {
                        return (
                          <CommentItem
                            {...sharedProps}
                            key={index}
                            comment={reply}
                            commentLevel={commentLevel + 1}
                            mostRecent={mostRecent}
                          />
                        );
                      })}
                  </>
                }
              />
            </ActionsWrapper>
          </Render>
        </div>
      </Render>
    </ComponentContainer>
  );
};
