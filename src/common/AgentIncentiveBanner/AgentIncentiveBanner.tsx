import { useSparkleDiscButtonIcon } from '@common/DesignLanguageAccent/SparkleDisc/use-sparkle-disc-button-icon';
import { classNames } from '@helpers/classNames';
import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { IconNames } from '@vanguard/Icon/IconNames';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import styles from './AgentIncentiveBanner.module.scss';
import adoFaceSvg from './images/incentive_banner.svg';

/**
 * `large` — the standalone card: illustration filling the right side, copy and CTA stacked on the left. Use it where
 * the banner IS the section (an empty state, a dashboard slot).
 *
 * `slim` — the one-line strip: small illustration left, copy centre, CTA right. Use it above or between existing
 * page content, where a full card would push the real content off screen.
 */
export type AgentIncentiveBannerVariant = "slim" | "large";

/**
 * The CTA's three colours are fixed hex values, not theme tokens: the banner sits on its own dark teal gradient on
 * every surface it appears on, so the surrounding surface's button theme must not reach it.
 *
 * The button's BACKGROUND is set in the stylesheet (`.cta`) — the vanguard secondary-button rules outrank a class
 * declaration, so it is overridden through their own custom properties. Label and arrow colours have to come from
 * these props instead: vanguard resolves the icon's colour in JS against `document.documentElement`, so a token
 * scoped to `.cta` would not reach it.
 */
const ADO_CTA_LABEL_COLOR = "#0c2d3b";
const ADO_CTA_LABEL_COLOR_ON_DARK = "var(--agent-surface-text, var(--fn-fg-on-dark))";
const ADO_DESCRIPTION_COLOR = "#c6d8e2";

export interface AgentIncentiveBannerProps {
  /** Headline, in Ado's own voice — it is Ado speaking, not the product ("You are not published in all major directories"). */
  title: string;
  /** One or two lines on what Ado will do about it ("I can help you get published and guide you through …"). */
  description: string;
  /** CTA label. Phrase it as the job being handed over ("Publish listings"), not as "open the chat". */
  buttonText: string;
  canOpenAgent: boolean;
  onOpen: () => void;
  /** Defaults to `large`. */
  variant?: AgentIncentiveBannerVariant;
  className?: string;
  /**
   * Under the design language the CTA leads with ADO's sparkle disc instead of the trailing arrow (the accent: an action
   * ADO carries out). Opt-in per placement, because each mark counts against its screen's three (SWP-17 "Close the
   * gap").
   */
  ctaWithSparkleDisc?: boolean;
}

/** Invitation to hand a job over to Ado. The host opens the chat and supplies the opening request. */
export const AgentIncentiveBanner = (props: AgentIncentiveBannerProps) => {
  const {
    title,
    description,
    buttonText,
    canOpenAgent,
    onOpen,
    variant = "large",
    className,
    ctaWithSparkleDisc = false,
  } = props;
  // Design language (SWP-17 note 6): the CTA is the white pill of dark surfaces, its label white (`.cta` sets the fill).
  const hasDesignLanguage = useHasDesignLanguageAttribute();
  const ctaLabelColor = hasDesignLanguage ? ADO_CTA_LABEL_COLOR_ON_DARK : ADO_CTA_LABEL_COLOR;
  // A Vanguard Button draws one icon: with the sparkle disc it leads the label and the arrow goes.
  const sparkleDiscIcon = useSparkleDiscButtonIcon();
  const ctaIcon =
    ctaWithSparkleDisc && sparkleDiscIcon.icon
      ? { ...sparkleDiscIcon, iconPosition: "left" as const }
      : { icon: IconNames.arrowRight, iconPosition: "right" as const };

  if (!canOpenAgent) {
    return null;
  }

  const isSlim = variant === "slim";

  return (
    <div className={classNames(styles.banner, isSlim && styles.slim, className)}>
      {/* Decorative: the copy already carries the meaning, so it stays out of the accessibility tree. */}
      <img className={styles.face} src={adoFaceSvg} alt="" aria-hidden={true} />

      <div className={styles.content}>
        <div className={styles.copy}>
          <Text
            type={isSlim ? TextTypes.textIntro : TextTypes.heading4}
            fontWeight={FontWeights.bold}
            color="--agent-face-feature"
          >
            {title}
          </Text>
          {/* Hardcoded per design — see ADO_CTA_LABEL_COLOR on the Button below for why these three are not tokens. */}
          <Text type={TextTypes.textHelp} color={ADO_DESCRIPTION_COLOR}>
            {description}
          </Text>
        </div>

        <Button
          className={styles.cta}
          type={ButtonTypes.secondary}
          size={ButtonSizes.extraLarge}
          {...ctaIcon}
          // `color` sets the label AND the arrow; `hoverColor` repeats it so neither flips to the theme's hover
          // token when the pointer is over the button.
          color={ctaLabelColor}
          hoverColor={ctaLabelColor}
          testId={"agent-incentive-banner-cta"}
          onClick={onOpen}
        >
          {buttonText}
        </Button>
      </div>
    </div>
  );
};
