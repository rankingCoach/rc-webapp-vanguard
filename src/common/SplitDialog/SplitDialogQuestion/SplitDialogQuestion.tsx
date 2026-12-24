import styles from './SplitDialogQuestion.module.scss';
import { TEXT_INK_LIGHT } from '@helpers/text-ink';
import { FontWeights, Text, type TextReplacements, TextTypes } from '@vanguard/Text/Text';
import { type ReactNode } from 'react';

export interface SplitDialogQuestionProps {
  /** The question (translated). */
  heading: string;
  /** A light sentence under it: a string is translated, a node is the caller's. */
  description?: ReactNode;
  /** Controls at the right of the heading (the AI assistant's button of P33, "Shorten URL"). */
  headingActions?: ReactNode;
  replacements?: TextReplacements;
  testId?: string;
  children?: ReactNode;
}

/**
 * One question of the form pane (sweep P31): heading 16 / 700 with an optional light 13 px sentence, then its controls
 * 16 px apart; 32 px between two questions.
 */
export const SplitDialogQuestion = (props: SplitDialogQuestionProps) => {
  const { heading, description, headingActions, replacements, testId, children } = props;

  return (
    <section data-slot="split-dialog-question" className={styles.question} data-testid={testId}>
      <div className={styles.head}>
        <div className={styles.text}>
          <h4 className={styles.heading}>
            <Text
              type={TextTypes.text}
              fontWeight={FontWeights.bold}
              color="var(--heading-color, var(--fn-fg, #263349))"
              replacements={replacements}
            >
              {heading}
            </Text>
          </h4>
          {description && (
            <div>
              {typeof description === 'string' ? (
                <Text type={TextTypes.textCaption} color={TEXT_INK_LIGHT} replacements={replacements}>
                  {description}
                </Text>
              ) : (
                description
              )}
            </div>
          )}
        </div>
        {headingActions && <div className={styles.actions}>{headingActions}</div>}
      </div>
      {children}
    </section>
  );
};
