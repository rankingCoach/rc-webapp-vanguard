import styles from './EmptyStateBlock.module.scss';
import { classNames } from '@helpers/classNames';
import { useIsDefaultVanguardLook } from '@helpers/is-design-language';
import { TEXT_INK, TEXT_INK_LIGHT } from '@helpers/text-ink';
import { Render } from '@vanguard/Render/Render';
import { FontWeights, Text, TextReplacements, TextTypes } from '@vanguard/Text/Text';
import type { LucideIcon } from 'lucide-react';
import React from 'react';
import { useVanguardBehaviour } from '../../vanguard-config/vanguard-config-context';

export interface EmptyStateBlockProps {
  /** The glyph in the disc (lucide). */
  icon: LucideIcon;
  /** `neutral`: an empty list or search (the tint). `danger`: a failed load or a crash (the red tint). */
  tone?: 'neutral' | 'danger';
  /** A translation key, or a node the caller already translated. */
  title?: React.ReactNode;
  /** One sentence: a translation key, or a node the caller already translated. */
  text?: React.ReactNode;
  replacements?: TextReplacements;
  /** The action(s) below the text, e.g. "Try again" as a muted button. */
  actions?: React.ReactNode;
  className?: string;
  testId?: string;
  /** The slot of the piece that is this block, e.g. `section-missing`. */
  'data-slot'?: string;
}

/**
 * The one empty and error block (SWP-08 notes 3 and 6): an icon backing, the title, one sentence of at most 440 px, the
 * action below. It looks the same with and without the design language.
 */
export const EmptyStateBlock = (props: EmptyStateBlockProps) => {
  const { icon: IconComponent, tone = 'neutral', title, text, replacements, actions, className, testId, 'data-slot': slot = 'empty-state-block' } = props;
  const defaultLook = useIsDefaultVanguardLook();
  const layout = useVanguardBehaviour('emptyStateBlock.layout');
  const modern = defaultLook && layout === 'modern';

  return (
    <div data-testid={testId} data-slot={slot} className={classNames(styles.block, modern && styles.modern, className)}>
      <span data-testid={testId ? `${testId}-icon` : undefined} className={classNames(styles.disc, styles[tone])}>
        <IconComponent size={24} strokeWidth={1.75} aria-hidden={true} />
      </span>
      <Render if={!!title}>
        {typeof title === 'string' ? (
          <Text
            type={TextTypes.textIntro}
            fontWeight={modern ? FontWeights.medium : FontWeights.bold}
            color={TEXT_INK}
            textAlign="center"
            className={styles.title}
            replacements={replacements}
          >
            {title}
          </Text>
        ) : (
          <div className={classNames(styles.title, styles.titleNode)}>{title}</div>
        )}
      </Render>
      <Render if={!!text}>
        {typeof text === 'string' ? (
          <Text
            type={TextTypes.textHelp}
            color={TEXT_INK_LIGHT}
            textAlign="center"
            className={styles.text}
            replacements={replacements}
          >
            {text}
          </Text>
        ) : (
          <div className={classNames(styles.text, styles.textNode)}>{text}</div>
        )}
      </Render>
      <Render if={!!actions}>
        <div className={styles.actions}>{actions}</div>
      </Render>
    </div>
  );
};
