import styles from "./ListPageRefreshButton.module.scss";
import { translationService } from "@services/translation.service";
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { IconNames } from '@vanguard/Icon';
import { Popover } from '@vanguard/Popover/Popover';

export interface ListPageRefreshAction {
  /** Translation key of the tooltip and the accessible name, e.g. "Refresh posts". */
  label: string;
  onClick: () => void;
  loading?: boolean;
  disabled?: boolean;
  testId?: string;
}

export interface ListPageRefreshButtonProps {
  action: ListPageRefreshAction;
}

/**
 * The list's refresh as a round icon button at the end of the filter row (GST-56): a muted button, glass on the cloud
 * under the design language, with its label as tooltip and accessible name.
 */
export const ListPageRefreshButton = (props: ListPageRefreshButtonProps) => {
  const { action } = props;
  const { label, onClick, loading = false, disabled = false, testId = "list-page-refresh-button" } = action;

  return (
    <Popover message={label} position="top">
      <span className={styles.anchor}>
        <Button
          type={ButtonTypes.muted}
          size={ButtonSizes.extraLarge}
          icon={IconNames.refresh}
          rounded
          isLoading={loading}
          disabled={disabled}
          onClick={onClick}
          ariaLabel={translationService.get(label).value}
          testId={testId}
        />
      </span>
    </Popover>
  );
};
