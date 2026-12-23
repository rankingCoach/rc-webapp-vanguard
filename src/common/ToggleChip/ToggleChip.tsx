import styles from './ToggleChip.module.scss';
import { classNames } from '@helpers/classNames';
import type { ReactNode } from 'react';

export interface ToggleChipProps {
  /** The chip's label: a translated `Text` (or `Text translate={false}` for a user value such as a keyword). */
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
 * reaches it and Space and Enter toggle it. A tinted pill, 32 px, 13 / 600: off the grey tint with the light text, on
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
      {children}
    </button>
  );
};
