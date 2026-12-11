import type { SocialMediaCommentType } from "@common/CommentItem/CommentItem";
import {
  COMMENT_ITEM_AI_BUDGET_EXCEEDED,
  type CommentItemPending,
  type CommentItemReplyContext,
  type CommentItemServices,
  CommentItemSourceType,
} from "@common/CommentItem/CommentItem.types";
import { Validations } from "@config/validations";
import { dFlex, flexGrow1, gap1, justifyContentBetween, mb1, mb2, mt2 } from "@globalStyles";
import { classNames } from "@helpers/classNames";
import { AIAssistant, type AIAssistantAdjustCallback } from "@vanguard/AIAssistant/AIAssistant";
import { Avatar } from "@vanguard/Avatar/Avatar";
import { Button, ButtonSizes, ButtonTypes } from "@vanguard/Button/Button";
import { ComponentContainer } from "@vanguard/ComponentContainer/ComponentContainer";
import { Render } from "@vanguard/Render/Render";
import { FontWeights, Text, TextTypes } from "@vanguard/Text/Text";
import { Textarea } from "@vanguard/Textarea/Textarea";
import React, { Suspense, useEffect, useState } from "react";
import styles from "./ReplyCommentItemForm.module.scss";

export type ReplyCommentItemFormProps = {
  comment?: SocialMediaCommentType;
  actionFinished?: () => void;
  mostRecent?: boolean;
  services?: CommentItemServices;
  pending?: CommentItemPending;
  onReply?: (text: string, context: CommentItemReplyContext) => Promise<unknown>;
  onGenerateReply?: (comment?: SocialMediaCommentType) => Promise<string>;
  onAiBudgetExceeded?: () => void;
  onAdjustReply: AIAssistantAdjustCallback;
};

export const ReplyCommentItemForm = (props: ReplyCommentItemFormProps) => {
  const {
    comment,
    actionFinished,
    mostRecent,
    services = {},
    pending = {},
    onReply,
    onGenerateReply,
    onAiBudgetExceeded,
    onAdjustReply,
  } = props;

  const canGenerateReply = !!onGenerateReply;

  /**
   * Reply Form
   */
  const [text, setText] = useState("");
  const [panelStatus, setPanelStatus] = useState<string>("closed");

  const [disableReplyButton, setDisableReplyButton] = useState(true);
  const [customerName, setCustomerName] = useState<string | undefined>(undefined);
  const [customerLogo, setCustomerLogo] = useState<string | undefined>(undefined);
  const [pageExternalId, setPageExternalId] = useState<string | undefined>(undefined);

  const { isAddingReply } = pending;
  const { instagram, facebook, linkedIn, x, isFbConnected, isInstagramConnected, isLinkedInConnected, isXConnected } =
    services;

  useEffect(() => {
    if (isFbConnected && comment?.socialMediaSourceType === CommentItemSourceType.FACEBOOK) {
      setCustomerName(facebook?.connectedPage ?? undefined);
      setPageExternalId(facebook?.pageExternalId ?? undefined);
      setCustomerLogo(facebook?.pageProfilePictureUrl ?? undefined);
      return;
    }

    if (isInstagramConnected && comment?.socialMediaSourceType === CommentItemSourceType.INSTAGRAM) {
      setCustomerName(instagram?.name ?? undefined);
      setPageExternalId(instagram?.pageExternalId ?? undefined);
      setCustomerLogo(instagram?.pageProfilePictureUrl ?? undefined);
      return;
    }

    if (isLinkedInConnected && comment?.socialMediaSourceType === CommentItemSourceType.LINKEDIN) {
      setCustomerName(linkedIn?.pageName ?? undefined);
      setPageExternalId(linkedIn?.pageExternalId ?? undefined);
      setCustomerLogo(linkedIn?.pageProfilePictureUrl ?? undefined);
      return;
    }

    if (isXConnected && comment?.socialMediaSourceType === CommentItemSourceType.X) {
      setCustomerName(x?.pageName ?? undefined);
      setPageExternalId(x?.pageExternalId ?? undefined);
      setCustomerLogo(x?.profilePictureUrl ?? undefined);
      return;
    }
  }, [isFbConnected, isInstagramConnected, isLinkedInConnected, isXConnected, facebook, instagram, linkedIn, x]);

  useEffect(() => {
    if (text != "") {
      setDisableReplyButton(false);
    } else {
      setDisableReplyButton(true);
    }
  }, [text]);

  /**
   * Submit
   */
  const handleReplySubmit = async () => {
    if (text === "") {
      console.error("Text is empty, cannot submit review reply");
      return;
    }

    return onReply?.(text, { comment, from: { name: customerName, id: pageExternalId } });
  };

  /**
   * AI Assistant Reply Generation
   */
  const generateCallback = async () => {
    try {
      const message = (await onGenerateReply?.(comment)) ?? "";
      setDisableReplyButton(false);
      return message;
    } catch (error) {
      if (error?.code === COMMENT_ITEM_AI_BUDGET_EXCEEDED) {
        onAiBudgetExceeded?.();
      }
      throw error;
    }
  };

  const ID = "TEXTAREA_" + (mostRecent ? "MOST_RECENT_" : "") + comment?.externalId;
  return (
    <ComponentContainer className={styles.container}>
      <div className={classNames(dFlex, gap1)}>
        <Avatar size={"small"} name={customerName} image={customerLogo} noHover={true} />

        <div className={classNames(flexGrow1)}>
          <div className={mb2}>
            <Text type={TextTypes.textHelp} fontWeight={FontWeights.bold} className={classNames(mb1)}>
              {customerName}
            </Text>

            <Render if={canGenerateReply}>
              <Suspense fallback={<span></span>}>
                <AIAssistant
                  id={"AIAssistant_" + comment?.externalId}
                  generateBtnText={"Generate reply"}
                  generateCallback={generateCallback}
                  adjustCallback={onAdjustReply}
                  value={text}
                  setValue={setText}
                  onPanelStatusChange={(s) => setPanelStatus(s)}
                  anchorElem={document.getElementById(ID)?.parentNode as HTMLElement}
                >
                  <Textarea
                    id={ID}
                    isLoading={panelStatus === "writing"}
                    value={text}
                    counter={false}
                    placeholder={"Your reply message"}
                    maxLength={Validations.CONFIG_REVIEWS_REPLY_MAX_LENGTH}
                    onChange={(e) => setText(e.target.value)}
                  />
                </AIAssistant>
              </Suspense>
            </Render>

            <Render if={!canGenerateReply}>
              <div className={mb2}>
                <Textarea
                  id={"TEXTAREA_" + (mostRecent ? "MOST_RECENT_" : "") + comment?.externalId}
                  value={text}
                  counter={true}
                  placeholder={"Your reply message"}
                  maxLength={Validations.CONFIG_REVIEWS_REPLY_MAX_LENGTH}
                  onChange={(e) => setText(e.target.value)}
                />
              </div>
            </Render>
          </div>

          <div className={classNames(dFlex, justifyContentBetween, mt2)}>
            <Button size={ButtonSizes.extraLarge}
              isLoading={isAddingReply}
              disabled={disableReplyButton || isAddingReply}
              onClick={async () => {
                await handleReplySubmit();
                actionFinished && actionFinished();

                setText("");
                setPanelStatus("closed");
              }}
            >
              {"Send reply"}
            </Button>

            <Button size={ButtonSizes.extraLarge}
              type={ButtonTypes.default}
              onClick={() => {
                actionFinished && actionFinished();

                setText("");
                setPanelStatus("closed");
              }}
            >
              Cancel
            </Button>
          </div>
        </div>
      </div>
    </ComponentContainer>
  );
};
