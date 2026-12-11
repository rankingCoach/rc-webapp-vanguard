import { ButtonTypes } from '@vanguard/Button/Button';
import { IconNames } from '@vanguard/Icon/IconNames';

/**
 * Shared CTA shape for every LandingPage section. Sections read only the fields
 * they support; extra optional fields are harmless.
 */
export interface LandingCta {
  label: string;
  onClick: () => void;
  type?: ButtonTypes;
  rounded?: boolean;
  icon?: IconNames;
  iconPosition?: 'right' | 'left';
  /** Pending state while the CTA's action is in flight (e.g. a POST it awaits before navigating). */
  isLoading?: boolean;
  disabled?: boolean;
  /** Translation key rendered as inline error text under the button when the action failed. */
  error?: string;
}

/**
 * `panel` (default): every section a full-width panel with its own background.
 * `cards`: sections on the page background, their items as surface cards (AW-276). Covers the sections the Social
 * landing page renders: hero, intro, carousel and stats.
 */
export type LandingPageLayout = 'panel' | 'cards';
