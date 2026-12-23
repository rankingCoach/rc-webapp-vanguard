import styles from './ConnectionChip.module.scss';
import { classNames } from '@helpers/classNames';
import { useIsDefaultVanguardLook } from '@helpers/is-design-language';
import { Icon, type IconNames } from '@vanguard/Icon';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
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
  /** @deprecated No effect: every chip is bold (regular in the default look). */
  isStrong?: boolean;
  testId: string;
}

/** One chip of a connection's row: its state, its visibility, the main connection, a capability with its level. */
export const ConnectionChip = (props: ConnectionChipProps) => {
  const { text, translate = true, replacements, tone = 'neutral', icon, leading, testId } = props;
  const defaultLook = useIsDefaultVanguardLook();
  return (
    <span className={classNames(styles.chip, styles[tone])} data-testid={testId}>
      {leading}
      {icon && (
        <Icon forceSize={12} color="currentColor">
          {icon}
        </Icon>
      )}
      <Text
        translate={translate}
        replacements={replacements}
        type={TextTypes.textCaption}
        fontWeight={defaultLook ? FontWeights.regular : FontWeights.bold}
        color="inherit"
      >
        {text}
      </Text>
    </span>
  );
};
