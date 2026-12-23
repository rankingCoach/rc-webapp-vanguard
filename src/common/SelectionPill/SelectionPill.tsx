import styles from './SelectionPill.module.scss';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import type { ReactNode } from 'react';

export interface SelectionPillProps {
  /** How many rows are selected; the pill is not rendered at 0. */
  count: number;
  /** The button that clears the selection, e.g. "Deselect all". */
  clearLabel: string;
  onClear: () => void;
  /** Further actions after the clear button: a danger action, then the one primary action. */
  children?: ReactNode;
  testId?: string;
  /** Test id of the count; default `<testId>-count`. */
  countTestId?: string;
  clearTestId?: string;
}

/**
 * The actions for the selected rows of a list: a floating white pill with a soft shadow, centred, 24 px above the bottom
 * edge of the view while the list is on screen (`position: sticky`), full width on the phone. It shows the count, a
 * text button that clears the selection, and the caller's further actions.
 */
export const SelectionPill = (props: SelectionPillProps) => {
  const { count, clearLabel, onClear, children, testId, countTestId, clearTestId } = props;

  if (count <= 0) {
    return null;
  }

  return (
    <div className={styles.dock}>
      <div className={styles.pill} role={'toolbar'} data-slot="selection-pill" data-testid={testId}>
        <Text
          className={styles.count}
          type={TextTypes.textHelp}
          fontWeight={FontWeights.bold}
          textWrap="no-wrap"
          replacements={{ count }}
          testId={countTestId ?? (testId ? `${testId}-count` : undefined)}
        >
          {'%count% selected'}
        </Text>
        <Button
          testId={clearTestId}
          type={ButtonTypes.default}
          size={ButtonSizes.large}
          className={styles.clear}
          fontWeight={FontWeights.bold}
          color="inherit"
          onClick={onClear}
        >
          {clearLabel}
        </Button>
        <div className={styles.actions}>{children}</div>
      </div>
    </div>
  );
};
