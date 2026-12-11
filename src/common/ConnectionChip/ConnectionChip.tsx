import styles from './ConnectionChip.module.scss';
import { classNames } from '@helpers/classNames';
import { Icon, type IconNames } from '@vanguard/Icon';
import { Text, TextTypes } from '@vanguard/Text/Text';
import type { ReactNode } from 'react';

/** The chip colours of the boards: state (ok / warn / error / neutral), the accent (main connection, "only me"). */
export type ConnectionChipTone = 'success' | 'warning' | 'danger' | 'neutral' | 'accent';

export interface ConnectionChipProps {
  /** Translation key (or a value with `translate={false}`). */
  text: string;
  translate?: boolean;
  replacements?: Record<string, string | number>;
  tone?: ConnectionChipTone;
  /** A Vanguard icon before the text. */
  icon?: IconNames;
  /** Any other mark before the text (the Drive logo). */
  leading?: ReactNode;
  /** The words carry weight (a state, a capability with a level above reading). */
  isStrong?: boolean;
  testId: string;
}

/** One chip of a connection's row: its state, its visibility, the main connection, a capability with its level. */
export const ConnectionChip = (props: ConnectionChipProps) => {
  const { text, translate = true, replacements, tone = 'neutral', icon, leading, isStrong = false, testId } = props;
  return (
    <span className={classNames(styles.chip, styles[tone], isStrong && styles.strong)} data-testid={testId}>
      {leading}
      {icon && (
        <Icon forceSize={12} color="currentColor">
          {icon}
        </Icon>
      )}
      <Text translate={translate} replacements={replacements} type={TextTypes.textCaption} color="inherit">
        {text}
      </Text>
    </span>
  );
};
