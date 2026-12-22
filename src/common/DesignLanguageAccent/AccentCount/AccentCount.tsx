import styles from './AccentCount.module.scss';
import { classNames } from '@helpers/classNames';
import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
import { Render } from '@vanguard/Render/Render';
import { Text } from '@vanguard/Text/Text';
import type { ReactNode } from 'react';

export interface AccentCountProps {
  count: number;
  /**
   * What a screen reader reads in place of the bare number, e.g. `<Text replacements={{ count }} context={…}>{"%count%
   * suggestions from ADO"}</Text>`. Without it the number itself is read, so give it whenever the label beside the
   * count does not already say what is counted.
   */
  accessibleText?: ReactNode;
  className?: string;
  testId?: string;
}

/**
 * The accent count (board GST-33 `.hi-count`): a 20 px pill, 11.5 / 700 tabular digits, `--agent-accent` with
 * `--agent-accent-text`. Counts what ADO suggests or what waits for the customer without a problem; a count of items
 * in a problem state takes TabCount's warning tone instead. No focus stop (the chip or tab around it is); a count of
 * 0 renders nothing, and so does the design language being off.
 */
export const AccentCount = (props: AccentCountProps) => {
  const { count, accessibleText, className, testId } = props;
  const designLanguage = useHasDesignLanguageAttribute();

  if (!designLanguage || count <= 0) {
    return null;
  }

  return (
    <span className={classNames(styles.count, className)} data-slot="accent-count" data-testid={testId}>
      <span aria-hidden={accessibleText ? true : undefined}>
        <Text translate={false} className={styles.number}>
          {String(count)}
        </Text>
      </span>
      <Render if={!!accessibleText}>
        <span className={styles.accessibleText}>{accessibleText}</span>
      </Render>
    </span>
  );
};
