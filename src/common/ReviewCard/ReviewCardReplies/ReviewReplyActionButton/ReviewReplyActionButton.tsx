import styles from './ReviewReplyActionButton.module.scss';
import { translationService } from '@services/translation.service';
import { Icon, IconNames } from '@vanguard/Icon';
import { Popover } from '@vanguard/Popover';

export interface ReviewReplyActionButtonProps {
  icon: IconNames;
  /**
   * The EXISTING translation key this action already ships under (`"Edit reply"`, `"Delete"` — the text buttons they
   * replace in the compact reply header). Both the hover tooltip and the `aria-label` resolve from it, so the
   * icon-only button keeps the same spoken name as the label it replaces.
   */
  label: string;
  onClick: () => void;
  testId?: string;
}

/**
 * A small icon-only action for the compact reply header (Edit / Delete, owner 2026-10-26) — a `Popover` tooltip plus
 * an `aria-label` resolved from the same key, since the icon alone carries no accessible name of its own.
 */
export const ReviewReplyActionButton = (props: ReviewReplyActionButtonProps) => {
  const { icon, label, onClick, testId } = props;
  const accessibleLabel = translationService.get(label).value;
  return (
    <Popover message={label} position="top">
      <button
        type="button"
        className={styles.button}
        aria-label={accessibleLabel}
        onClick={onClick}
        data-testid={testId}
      >
        <Icon color={'--fn-fg-lightest'} forceSize={14}>
          {icon}
        </Icon>
      </button>
    </Popover>
  );
};
