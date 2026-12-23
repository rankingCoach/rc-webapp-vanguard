import styles from './SurfaceCard.module.scss';
import { classNames } from '@helpers/classNames';
import React from 'react';

export type SurfaceCardProps = {
  children: React.ReactNode;
  className?: string;
  testId?: string;
  /** For content without its own padding. A Text or an EditableCard without padding gets the same 24px without it. */
  padded?: boolean;
  /**
   * `false` lets content reach outside the card (e.g. a logo hanging below it). The card then no longer rounds its
   * children's corners: content that fills the card rounds itself.
   */
  clipContent?: boolean;
};

export const SurfaceCard = (props: SurfaceCardProps) => {
  const { children, className, testId, padded, clipContent = true } = props;

  return (
    <div
      data-testid={testId}
      data-slot={'surface-card'}
      className={classNames(styles.card, padded && styles.padded, !clipContent && styles.unclipped, className)}
    >
      {children}
    </div>
  );
};
