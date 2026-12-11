import styles from './ReviewCardReplyHeaderActions.module.scss';
import { IconNames } from '@vanguard/Icon';
import { Render } from '@vanguard/Render';
import type { ComponentType, PropsWithChildren } from 'react';
import { ReviewReplyActionButton } from '../ReviewReplyActionButton/ReviewReplyActionButton';

export interface ReviewCardReplyHeaderActionsProps {
  canEditReply: boolean;
  canDeleteReply: boolean;
  onEdit?: () => void;
  onDelete?: () => void;
  actionsWrapper: ComponentType<PropsWithChildren>;
}

/**
 * Design language (GST-25, GST-80): the reply's Edit / Delete as quiet icon-only buttons at the end of its header row,
 * instead of the labelled buttons under the text. Same test id and keys as the labelled buttons.
 */
export const ReviewCardReplyHeaderActions = (props: ReviewCardReplyHeaderActionsProps) => {
  const { canEditReply, canDeleteReply, onEdit, onDelete, actionsWrapper: ActionsWrapper } = props;

  if (!canEditReply && !canDeleteReply) return null;

  return (
    <ActionsWrapper>
      <div className={styles.actions}>
        <Render if={canEditReply}>
          <ReviewReplyActionButton
            icon={IconNames.edit}
            label={'Edit reply'}
            onClick={onEdit}
            testId={'review-card-reply-edit-button'}
          />
        </Render>
        <Render if={canDeleteReply}>
          <ReviewReplyActionButton
            icon={IconNames.trash}
            label={'Delete'}
            onClick={onDelete}
            testId={'review-card-reply-delete-button'}
          />
        </Render>
      </div>
    </ActionsWrapper>
  );
};
