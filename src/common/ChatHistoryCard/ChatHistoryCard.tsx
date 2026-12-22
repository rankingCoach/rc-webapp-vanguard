import classNames from "classnames";
import { Button, ButtonTypes } from "@vanguard/Button/Button";
import { ComponentContainer } from "@vanguard/ComponentContainer/ComponentContainer";
import { IconNames } from "@vanguard/Icon/IconNames";
import { RelativeTime } from "@vanguard/RelativeTime/RelativeTime";
import { FontWeights, Text, TextTypes } from "@vanguard/Text/Text";
import styles from "./ChatHistoryCard.module.scss";

export interface ChatHistoryTitleEdit {
  isEditing: boolean;
  draft: string;
  onStart: () => void;
  onChange: (draft: string) => void;
  onSave: () => void | Promise<void>;
  onCancel: () => void;
  onBlur: () => void;
}

export interface ChatHistoryCardProps {
  title?: string | null;
  summary?: string | null;
  productName?: string;
  paletteClassName?: string;
  modifiedTime?: string;
  isManuallyEdited?: boolean;
  isScheduled?: boolean;
  titleEdit: ChatHistoryTitleEdit;
  onDelete: () => void;
}

export const ChatHistoryCard = ({
  title,
  summary,
  productName,
  paletteClassName,
  modifiedTime,
  isManuallyEdited,
  isScheduled,
  titleEdit,
  onDelete,
}: ChatHistoryCardProps) => {
  return (
    <ComponentContainer
      className={classNames(
        paletteClassName,
        styles.historyCard,
        !productName ? styles.genericChat : null,
      )}
    >
      <div className={styles.header}>
        <div className={styles.conversationHeaderInfo}>
          {productName ? (
            <div className={styles.productName}>
              <Text
                type={TextTypes.textCaption}
                color={"var(--product-color600, var(--vgk-role-accent))"}
              >
                {productName}
              </Text>
            </div>
          ) : null}
          {modifiedTime ? (
            // context "other": Vanguard's counted keys ("%number% hours ago", always 2 or more) carry their plural as
            // the MANY value, and Text serves ONE without a context ("vor 2 Stunde"); the uncounted keys ("an hour
            // ago") have no MANY value and fall back to their one text.
            <RelativeTime
              type={TextTypes.textCaption}
              color="var(--fn-fg-light)"
              context="other"
            >
              {modifiedTime}
            </RelativeTime>
          ) : null}
          {isManuallyEdited ? (
            <>
              <Text translate={false}>{"· "}</Text>
              <Text type={TextTypes.textCaption} color="var(--fn-fg-light)">
                edited
              </Text>
            </>
          ) : null}
          {/* SCHEDULE-spawned run (UX overhaul W4 item 19): mark it so the history never reads as a chat the owner
              started. Only SCHEDULE — PHONE_CALL conversations keep their own treatment. */}
          {isScheduled ? (
            <span className={styles.scheduledTaskChip}>
              <Text type={TextTypes.textCaption} color="var(--fn-fg-light)">
                {"Automated task"}
              </Text>
            </span>
          ) : null}
        </div>
        <div className={styles.headerActions}>
          {!titleEdit.isEditing ? (
            <Button
              type={ButtonTypes.muted}
              rounded
              icon={IconNames.edit}
              ariaLabel="Edit conversation title"
              onClick={(event) => {
                event.stopPropagation();
                titleEdit.onStart();
              }}
            />
          ) : null}
          <Button
            type={ButtonTypes.muted}
            rounded
            icon={IconNames.trash}
            ariaLabel="Delete conversation"
            onClick={(event) => {
              event.stopPropagation();
              onDelete();
            }}
          />
        </div>
      </div>
      {titleEdit.isEditing ? (
        <input
          className={styles.titleInput}
          value={titleEdit.draft}
          autoFocus
          placeholder={"Conversation title"}
          aria-label={"Conversation title"}
          onClick={(event) => event.stopPropagation()}
          onChange={(event) => titleEdit.onChange(event.target.value)}
          onKeyDown={(event) => {
            event.stopPropagation();
            if (event.key === "Enter") {
              void titleEdit.onSave();
            } else if (event.key === "Escape") {
              titleEdit.onCancel();
            }
          }}
          onBlur={titleEdit.onBlur}
        />
      ) : (
        <Text type={TextTypes.textHelp} fontWeight={FontWeights.bold}>
          {title}
        </Text>
      )}
      <Text type={TextTypes.textCaption}>{summary}</Text>
    </ComponentContainer>
  );
};
