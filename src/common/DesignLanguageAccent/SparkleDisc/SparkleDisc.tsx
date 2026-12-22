import styles from './SparkleDisc.module.scss';
import { classNames } from '@helpers/classNames';
import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
import { AccentGlyph } from '../AccentGlyph/AccentGlyph';

export interface SparkleDiscProps {
  /** 16 px (default: before a text or in a small control) or 20 px (before a larger title). */
  size?: 16 | 20;
  className?: string;
  testId?: string;
}

/**
 * ADO's sparkle in a filled disc (board GST-33 `.hi-spark`): `--agent-accent` with a `--agent-accent-text` glyph. It
 * leads a text ADO wrote or an action ADO carries out; the label beside it carries the meaning, so the disc is
 * hidden from screen readers. Inside a Vanguard Button (whose children are text only) use `useSparkleDiscButtonIcon`
 * instead. Renders nothing while the design language is off.
 */
export const SparkleDisc = (props: SparkleDiscProps) => {
  const { size = 16, className, testId } = props;
  const designLanguage = useHasDesignLanguageAttribute();

  if (!designLanguage) {
    return null;
  }

  return (
    <span
      className={classNames(styles.disc, size === 20 && styles.large, className)}
      aria-hidden="true"
      data-slot="sparkle-disc"
      data-testid={testId}
    >
      <AccentGlyph name="sparkles" size={size === 20 ? 12 : 10} strokeWidth={2.4} />
    </span>
  );
};
