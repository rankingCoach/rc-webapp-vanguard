import styles from './CardSection.module.scss';
import { FontWeights, Text, TextReplacements, TextTypes } from '@vanguard/Text/Text';
import React from 'react';

export type CardSectionProps = {
  title: string;
  /** The title's type; a non-heading type stays a level-4 heading through `role="heading"` and `aria-level`. */
  titleType?: TextTypes;
  /** An array renders one paragraph per entry, each its own translation key. */
  subtitle?: string | string[];
  /** Placeholders of the title and subtitle, e.g. `%location%`. */
  replacements?: TextReplacements;
  /** Controls right of the title (buttons, pickers); they wrap below it on narrow screens. */
  headerActions?: React.ReactNode;
  children: React.ReactNode;
  testId?: string;
};

/**
 * Titled section laying its cards out on a two-column grid; `cardSectionFullWidth` makes a card span both, and
 * `CardSectionStack` puts two cards one above the other in one cell.
 */
export const CardSection = (props: CardSectionProps) => {
  const { title, titleType = TextTypes.heading4, subtitle, replacements, headerActions, children, testId } = props;
  const isHeadingType = titleType.startsWith('heading') || titleType.startsWith('display');
  const subtitleParagraphs = subtitle === undefined ? [] : Array.isArray(subtitle) ? subtitle : [subtitle];

  return (
    <section data-testid={testId} data-slot={'card-section'} className={styles.section}>
      <div className={styles.header} data-slot={'card-section-header'}>
        <div className={styles.titles}>
          <Text
            type={titleType}
            fontWeight={FontWeights.bold}
            role={isHeadingType ? undefined : 'heading'}
            aria-level={isHeadingType ? undefined : 4}
            replacements={replacements}
          >
            {title}
          </Text>
          {subtitleParagraphs.map((subtitleParagraph) => (
            <Text
              key={subtitleParagraph}
              type={TextTypes.textHelp}
              color={'var(--fn-fg-light)'}
              replacements={replacements}
            >
              {subtitleParagraph}
            </Text>
          ))}
        </div>
        {headerActions && (
          <div className={styles.actions} data-slot={'card-section-actions'}>
            {headerActions}
          </div>
        )}
      </div>
      <div className={styles.grid} data-slot={'card-section-grid'}>
        {children}
      </div>
    </section>
  );
};

export const cardSectionFullWidth = styles.fullWidth;
