import styles from './SplitDialogStepHeading.module.scss';
import { classNames } from '@helpers/classNames';
import { TEXT_INK_LIGHT } from '@helpers/text-ink';
import { FontWeights, Text, type TextReplacements, TextTypes } from '@vanguard/Text/Text';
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

/** The form pane's step title (sweep P31): a bold heading 4, an optional light sentence under it. */
export const SplitDialogStepHeading = (props: SplitDialogStepHeadingProps) => {
  const { title, description, replacements, centred = false, testId } = props;

  return (
    <div
      data-slot="split-dialog-step-heading"
      className={classNames(styles.heading, centred && styles.centred)}
      data-testid={testId}
    >
      <div className={styles.title}>
        {/* heading4 renders an h4; the title stays a level 3 heading */}
        <Text type={TextTypes.heading4} fontWeight={FontWeights.bold} aria-level={3} replacements={replacements}>
          {title}
        </Text>
      </div>
      {description && (
        <div>
          {typeof description === 'string' ? (
            <Text type={TextTypes.textHelp} color={TEXT_INK_LIGHT} replacements={replacements}>
              {description}
            </Text>
          ) : (
            description
          )}
        </div>
      )}
    </div>
  );
};
