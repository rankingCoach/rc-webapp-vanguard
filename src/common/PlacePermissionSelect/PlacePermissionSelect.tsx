import { Icon, IconNames } from '@vanguard/Icon';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import { type Ref, useId } from 'react';
import styles from './PlacePermissionSelect.module.scss';

export interface PlacePermissionSelectProps {
  label: string;
  valueLabel: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  triggerRef?: Ref<HTMLButtonElement>;
  popup?: 'menu' | 'dialog';
  testId: string;
  isDisabled?: boolean;
  status?: 'saving' | 'saved';
}

/** The trigger for a host-provided permission menu or sheet. */
export const PlacePermissionSelect = ({
  label,
  valueLabel,
  open,
  onOpenChange,
  triggerRef,
  popup = 'menu',
  testId,
  isDisabled = false,
  status,
}: PlacePermissionSelectProps) => {
  const valueId = useId();

  return (
    <button
      ref={triggerRef}
      type="button"
      className={styles.trigger}
      aria-haspopup={popup}
      aria-expanded={open}
      aria-busy={status === 'saving'}
      aria-label={label}
      aria-describedby={valueId}
      disabled={isDisabled}
      data-testid={testId}
      data-status={status}
      onClick={() => onOpenChange(!open)}
      onKeyDown={(event) => {
        if (event.key === 'ArrowDown' && !open && !isDisabled) {
          event.preventDefault();
          onOpenChange(true);
        }
      }}
    >
      <Text id={valueId} type={TextTypes.textHelp} fontWeight={FontWeights.medium} color="inherit" translate={false} ellipsis>
        {valueLabel}
      </Text>
      {status === 'saving' && <span className={styles.spinner} data-testid={`${testId}-saving`} aria-hidden="true" />}
      {status === 'saved' && (
        <span className={styles.saved} data-testid={`${testId}-saved`} aria-hidden="true">
          <Icon forceSize={14} color="currentColor">{IconNames.check}</Icon>
        </span>
      )}
      <span className={styles.chevron} aria-hidden="true">
        <Icon forceSize={14} color="currentColor">{IconNames.caretDown}</Icon>
      </span>
    </button>
  );
};
