import styles from './TabCount.module.scss';
import { classNames } from '@helpers/classNames';
import { Render } from '@vanguard/Render/Render';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import type { ReactNode } from 'react';

export interface TabCountProps {
  count: number;
  /** `warn`: items that need the customer (the warning tone, never the highlight). `neutral`: a plain number. */
  tone?: 'warn' | 'neutral';
  /**
   * What a screen reader reads in place of the bare number, e.g. the sentence of the notice the count stands for. A
   * translated node; without it the number itself is read.
   */
  accessibleText?: ReactNode;
  className?: string;
  testId?: string;
}

/**
 * A count inside a tab label or beside a label (P14; SWP-09, 18, 22): an 18 px pill, 11 / 700, in the warning or the
 * neutral tone. It is no focus stop (the tab is); a count of 0 renders nothing.
 */
export const TabCount = (props: TabCountProps) => {
  const { count, tone = 'neutral', accessibleText, className, testId } = props;

  if (count <= 0) {
    return null;
  }

  return (
    <span data-slot="tab-count" data-testid={testId} className={classNames(styles.count, styles[tone], className)}>
      <span aria-hidden={accessibleText ? true : undefined}>
        <Text
          type={TextTypes.textCaption}
          fontWeight={FontWeights.bold}
          color="inherit"
          translate={false}
          className={styles.number}
        >
          {String(count)}
        </Text>
      </span>
      <Render if={!!accessibleText}>
        <span className={styles.accessibleText}>{accessibleText}</span>
      </Render>
    </span>
  );
};
