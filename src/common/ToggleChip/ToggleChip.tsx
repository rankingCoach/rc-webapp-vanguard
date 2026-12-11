import styles from './ToggleChip.module.scss';
import { classNames } from '@helpers/classNames';
import type { ReactNode } from 'react';

export interface ToggleChipProps {
  /** The chip's label: a translated `Text` (or `Text translate={false}` for a user value such as a keyword). */
  children: ReactNode;
  pressed: boolean;
  onToggle: () => void;
  /** The caller's own look while the design language is off; under the design language the chip's look wins. */
  className?: string;
  /** Added while pressed, next to `className`. */
  pressedClassName?: string;
  testId?: string;
}

/**
 * A chip that toggles one choice on and off (P26; SWP-40, 41): a real `button` with `aria-pressed`, so the keyboard
 * reaches it and Space and Enter toggle it. Under the design language it is a tinted pill, 32 px, 13 / 600: off the
 * tint with the light text, on the selected step, the one focus ring. Without the design language it is an unstyled
 * button and the caller's `className` draws it as before.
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
