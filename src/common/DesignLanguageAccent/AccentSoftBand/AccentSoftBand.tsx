import styles from './AccentSoftBand.module.scss';
import { classNames } from '@helpers/classNames';
import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
import { Text, TextReplacements } from '@vanguard/Text/Text';
import { SparkleDisc } from '../SparkleDisc/SparkleDisc';

export interface AccentSoftBandProps {
  /** The translation key of the one line, e.g. "ADO corrected %entries% this week". */
  text: string;
  /**
   * Values of the line's placeholders. Text parses the translated line as HTML, so the counted part is bold as the board
   * shows it with `{ entries: "<b>4 entries</b>" }`; only for values the app formats itself, never for customer text.
   */
  replacements?: TextReplacements;
  /** For a count in the line: "one" or "other" (the key's MANY value). */
  context?: 'one' | 'other';
  className?: string;
  testId?: string;
}

/**
 * Rare: one line inside a card that sums up what ADO did (board GST-33 `.hi-band`): `--agent-accent-light` ground,
 * normal text (`--fn-fg`, never `--agent-accent-text`: a theme's -on can be white), led by the sparkle disc. Never
 * with an alert icon. Renders nothing while the design language is off.
 */
export const AccentSoftBand = (props: AccentSoftBandProps) => {
  const { text, replacements, context, className, testId } = props;
  const designLanguage = useHasDesignLanguageAttribute();

  if (!designLanguage) {
    return null;
  }

  return (
    <div className={classNames(styles.band, className)} data-slot="accent-soft-band" data-testid={testId}>
      <SparkleDisc />
      <Text className={styles.text} replacements={replacements} context={context}>
        {text}
      </Text>
    </div>
  );
};
