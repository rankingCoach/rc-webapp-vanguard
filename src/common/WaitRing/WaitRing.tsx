import styles from './WaitRing.module.scss';
import { classNames } from '@helpers/classNames';
import { TEXT_INK_LIGHT } from '@helpers/text-ink';
import { Text, TextTypes } from '@vanguard/Text/Text';
import React from 'react';

export interface WaitRingProps {
  /** A translation key below the ring, e.g. "Loading your project"; none: the ring alone. */
  label?: string;
  className?: string;
  testId?: string;
}

/**
 * The design language's wait (P38, SWP-37): the ring of the full-screen loader (a 64 px white disc with the 28 px
 * accent ring) centred in its parent, with an optional line below. Not a veil: it covers nothing, the page around it
 * stays usable. Announced as a status; the label names it, otherwise "Loading...".
 */
export const WaitRing = (props: WaitRingProps) => {
  const { label, className, testId = 'wait-ring' } = props;

  return (
    <div data-slot="wait-ring" data-testid={testId} role={'status'} className={classNames(styles.waitRing, className)}>
      <span className={styles.disc} aria-hidden={true}>
        <span className={styles.ring} />
      </span>
      <Text
        type={TextTypes.textHelp}
        color={TEXT_INK_LIGHT}
        textAlign="center"
        className={label ? undefined : styles.visuallyHidden}
      >
        {label ?? 'Loading...'}
      </Text>
    </div>
  );
};
