import styles from './ToggleChip.module.scss';
import { classNames } from '@helpers/classNames';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import type { ReactNode } from 'react';

export interface ToggleChipProps {
  /**
   * The chip's label: a string (printed as passed), or a `Text` of your own with
   * `type={TextTypes.textCaption} fontWeight={FontWeights.bold} color="inherit"`.
   */
  children: ReactNode;
  pressed: boolean;
  onToggle: () => void;
  /** For the chip's place in the caller's layout (margin, flex); its look is the chip's own. */
  className?: string;
  /** @deprecated The pressed chip draws itself in every look. */
  pressedClassName?: string;
  testId?: string;
}

/**
 * A chip that toggles one choice on and off (P26; SWP-40, 41): a real `button` with `aria-pressed`, so the keyboard
 * reaches it and Space and Enter toggle it. A tinted pill, 32 px, a bold caption: off the grey tint with the light text, on
 * the selected colours.
 */
export const ToggleChip = (props: ToggleChipProps) => {
  const { children, pressed, onToggle, className, pressedClassName, testId } = props;

  return (
    <button
      type="button"
      aria-pressed={pressed}
      data-slot="toggle-chip"
      data-testid={testId}
      className={classNames(styles.chip, pressed && styles.pressed, className, pressed && pressedClassName)}
      onClick={onToggle}
    >
      {typeof children === 'string' ? (
        <Text type={TextTypes.textCaption} fontWeight={FontWeights.bold} color="inherit" translate={false}>
          {children}
        </Text>
      ) : (
        children
      )}
    </button>
  );
};
