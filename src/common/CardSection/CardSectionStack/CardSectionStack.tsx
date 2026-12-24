import styles from './CardSectionStack.module.scss';
import { classNames } from '@helpers/classNames';
import React from 'react';

export type CardSectionStackProps = {
  /** One or two cards, the first above the second; a lone card takes the height of both. */
  children: React.ReactNode;
  className?: string;
  testId?: string;
};

/**
 * One cell of CardSection's grid holding up to two cards one above the other. Two stacks side by side keep their
 * cards on the same two rows and end at the same height; on the single-column layout the cards of a stack stay
 * together, so the reading order is stack by stack.
 */
export const CardSectionStack = (props: CardSectionStackProps) => {
  const { children, className, testId } = props;

  return (
    <div data-testid={testId} data-slot={'card-section-stack'} className={classNames(styles.stack, className)}>
      {children}
    </div>
  );
};
