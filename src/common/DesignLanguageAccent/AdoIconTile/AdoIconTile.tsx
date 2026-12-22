import styles from './AdoIconTile.module.scss';
import { classNames } from '@helpers/classNames';
import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
import { translationService } from '@services/translation.service';
import { AccentGlyph, AccentGlyphName } from '../AccentGlyph/AccentGlyph';

export interface AdoIconTileProps {
  /** ADO's sparkle (default) or ADO's mark; the rule allows no other glyph on this tile. */
  glyph?: AccentGlyphName;
  /** 32 px (`small`, the tile of a list row), 40 px (`medium`, default) or 48 px (`large`). */
  size?: 'small' | 'medium' | 'large';
  /**
   * A translation key read as the tile's name ("Suggestion from ADO") when the card or row does not say in words that it
   * is ADO's. Without it the tile is decorative and hidden from screen readers.
   */
  accessibleLabel?: string;
  className?: string;
  testId?: string;
}

const GLYPH_SIZE = { small: 16, medium: 20, large: 20 } as const;

/**
 * The icon tile of a card or row that is ADO's (board GST-33 `.hi-tile`): `--agent-accent-light` ground with a
 * `--agent-accent-dark` glyph, 32 / 40 / 48 px. Only for something ADO suggests or did (an idea card, ADO's
 * chronicle entry); other icon tiles keep their tone. Renders nothing while the design language is off.
 */
export const AdoIconTile = (props: AdoIconTileProps) => {
  const { glyph = 'sparkles', size = 'medium', accessibleLabel, className, testId } = props;
  const designLanguage = useHasDesignLanguageAttribute();

  if (!designLanguage) {
    return null;
  }

  return (
    <span
      className={classNames(styles.tile, styles[size], className)}
      role={accessibleLabel ? 'img' : undefined}
      aria-label={accessibleLabel ? translationService.get(accessibleLabel).value : undefined}
      aria-hidden={accessibleLabel ? undefined : true}
      data-slot="ado-icon-tile"
      data-testid={testId}
    >
      <AccentGlyph name={glyph} size={GLYPH_SIZE[size]} />
    </span>
  );
};
