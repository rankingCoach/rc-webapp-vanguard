import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
import { IconNames } from '@vanguard/Icon';
import { IconSize } from '@vanguard/Icon/Icon';

/** The icon props of a Vanguard Button that draw the sparkle disc before its label. */
export interface SparkleDiscButtonIconProps {
  icon?: IconNames;
  iconSize?: IconSize;
  iconHasCircle?: boolean;
  iconFillColor?: string;
  iconColor?: string;
}

/**
 * The sparkle disc ON a Vanguard Button whose action ADO carries out ("Mit ADO bearbeiten", "Optimieren", "Beitrag
 * generieren"): a Button takes text children only, so the disc is its own icon in a circle, `--agent-accent` with a
 * `--agent-accent-text` glyph, as the ADO home's starters draw it. Spread the result on the Button: `<Button
 * {...sparkleDisc}>`. The button keeps its own kind (petrol, glass or tinted); without the design language the
 * result is empty and the button stays as it is.
 */
export const useSparkleDiscButtonIcon = (): SparkleDiscButtonIconProps => {
  const designLanguage = useHasDesignLanguageAttribute();

  if (!designLanguage) {
    return {};
  }

  return {
    icon: IconNames.ai,
    iconSize: IconSize.small,
    iconHasCircle: true,
    iconFillColor: 'var(--agent-accent, var(--vgk-role-hi-fallback))',
    iconColor: 'var(--agent-accent-text, var(--vgk-role-hi-on-fallback))',
  };
};
