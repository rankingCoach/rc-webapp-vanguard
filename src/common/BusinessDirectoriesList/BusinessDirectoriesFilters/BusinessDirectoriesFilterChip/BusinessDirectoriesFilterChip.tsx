import styles from './BusinessDirectoriesFilterChip.module.scss';
import { classNames } from '@helpers/classNames';
import React from 'react';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';

export interface BusinessDirectoriesFilterChipProps {
  /** Status name, e.g. "Not found". */
  title: string;
  /** Number of directories with this status. */
  count: number;
  isSelected: boolean;
  onToggle: () => void;
  /**
   * `warning`: the count counts directories in a warning state (incomplete, action required). The design language
   * shows that count in the warning tone, never in the highlight yellow (GST-42 note 7); without it the chip is unchanged.
   */
  countTone?: 'neutral' | 'warning';
  testId?: string;
}

/**
 * One directory status filter as a chip, like the AI Visibility category filter: muted grey, darker while selected.
 * Several filters can be on at once, so this is a native toggle button: Vanguard's Button does not pass aria-pressed
 * on to the DOM.
 */
export const BusinessDirectoriesFilterChip = (props: BusinessDirectoriesFilterChipProps) => {
  const { title, count, isSelected, onToggle, countTone = 'neutral', testId } = props;

  return (
    <button
      type={'button'}
      className={classNames(styles.chip, isSelected && styles.chipSelected)}
      aria-pressed={isSelected}
      onClick={onToggle}
      data-testid={testId}
    >
      <Text type={TextTypes.textHelp} fontWeight={FontWeights.medium} color={'--fn-fg'} textTight={true}>
        {title}
      </Text>
      <span
        className={classNames(styles.count, countTone === 'warning' && styles.countWarning)}
        data-testid={testId ? `${testId}-count` : undefined}
      >
        <Text
          type={TextTypes.textHelp}
          fontWeight={FontWeights.bold}
          color={'var(--directories-filter-count-color, var(--fn-fg))'}
          textTight={true}
          translate={false}
        >
          {count}
        </Text>
      </span>
    </button>
  );
};
