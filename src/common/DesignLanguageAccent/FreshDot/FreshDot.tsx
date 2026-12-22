import styles from './FreshDot.module.scss';
import { classNames } from '@helpers/classNames';
import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
import { translationService } from '@services/translation.service';

export interface FreshDotProps {
  /** The translation key read as the dot's name; default "New". */
  accessibleLabel?: string;
  className?: string;
  testId?: string;
}

/**
 * The 8 px dot of an unseen item (board GST-33 `.hi-dot`): `--agent-accent` with a 1 px `--agent-accent-dark` ring.
 * Always beside the item's bold title, never alone; at most three rows of a list carry it, from the fourth on the
 * list head carries one AccentCount. Read as "New". Renders nothing while the design language is off.
 */
export const FreshDot = (props: FreshDotProps) => {
  const { accessibleLabel = 'New', className, testId } = props;
  const designLanguage = useHasDesignLanguageAttribute();

  if (!designLanguage) {
    return null;
  }

  return (
    <span
      className={classNames(styles.dot, className)}
      role="img"
      aria-label={translationService.get(accessibleLabel).value}
      data-slot="fresh-dot"
      data-testid={testId}
    />
  );
};
