import styles from './SplitDialogStepHeading.module.scss';
import { classNames } from '@helpers/classNames';
import { Text, type TextReplacements } from '@vanguard/Text/Text';
import { type ReactNode } from 'react';

export interface SplitDialogStepHeadingProps {
  /** The step's title (translated). */
  title: string;
  /** One sentence under it: a string is translated, a node is the caller's. */
  description?: ReactNode;
  replacements?: TextReplacements;
  /** Centred, for a full-width step (the post choice before the steps). */
  centred?: boolean;
  testId?: string;
}

/** The form pane's step title (sweep P31): 24 / 32 / 700, an optional sentence 14 / 21 light under it. */
export const SplitDialogStepHeading = (props: SplitDialogStepHeadingProps) => {
  const { title, description, replacements, centred = false, testId } = props;

  return (
    <div
      data-slot="split-dialog-step-heading"
      className={classNames(styles.heading, centred && styles.centred)}
      data-testid={testId}
    >
      <h3 className={styles.title}>
        <Text replacements={replacements}>{title}</Text>
      </h3>
      {description && (
        <div className={styles.description}>
          {typeof description === 'string' ? <Text replacements={replacements}>{description}</Text> : description}
        </div>
      )}
    </div>
  );
};
