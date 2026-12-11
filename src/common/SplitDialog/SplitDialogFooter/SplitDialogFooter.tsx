import styles from './SplitDialogFooter.module.scss';
import { classNames } from '@helpers/classNames';
import { type ReactNode } from 'react';

export interface SplitDialogFooterProps {
  /** The way out (Cancel, Back): a tinted button at the left. */
  start?: ReactNode;
  /** The further actions and the one main action, in reading order (the main action last). */
  end?: ReactNode;
  /**
   * Below 768 px: `row` (default) keeps one row with the main action growing; `mainOnTop` puts the main action alone on
   * the first row and the other buttons in halves under it (the event and post setup, SWP-50 note 11).
   */
  phoneLayout?: 'row' | 'mainOnTop';
  testId?: string;
}

/**
 * The pinned footer of the full-screen dialog's form pane (sweep P24 / P31) for a flow that renders its own buttons
 * (where Vanguard `ModalStepper` draws `ModalFooter`, `SplitDialogFrame` gives that footer the same look): the
 * dialog's own surface with a 1 px line above, the way out at the left, the main action at the right, buttons 40 px.
 * Below 768 px the buttons are 48 px, in one row with the main action growing, or with the main action on top.
 */
export const SplitDialogFooter = (props: SplitDialogFooterProps) => {
  const { start, end, phoneLayout = 'row', testId } = props;

  return (
    <div
      data-slot="split-dialog-footer"
      className={classNames(styles.footer, phoneLayout === 'mainOnTop' && styles.mainOnTop)}
      data-testid={testId}
    >
      <div className={styles.start}>{start}</div>
      <div className={styles.end}>{end}</div>
    </div>
  );
};
