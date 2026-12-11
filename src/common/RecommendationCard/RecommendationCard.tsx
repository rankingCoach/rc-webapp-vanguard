import { AiGlow } from '@vanguard/AiGlow/AiGlow';
import { IconNames } from '@vanguard/Icon/IconNames';
import { TextReplacements } from '@vanguard/Text/Text';
import React, { useState } from 'react';
import { ClosedRecommendationCard } from './ClosedRecommendationCard';
import { OpenRecommendationCard } from './OpenRecommendationCard';

import styles from './RecommendationCard.module.scss';

export interface RecommendationCardProps {
  title: string | string[];
  noBorder?: boolean;
  description: string;
  svgIcon?: any;
  details?: React.ReactNode;
  ctaIcon?: IconNames;
  ctaText?: string;
  isClosed?: boolean;
  ctaOnClick?: () => void;
  onClose?: () => void;
  /** Render the card inside the Vanguard `AiGlow` — softened to the blurred halo only (the `.aiGlow` module class zeroes the glow's stroke and gradient-ring variables). */
  useAiGlow?: boolean;
  /** Token replacements (e.g. `%planName%`) applied by the `Text`/`Button` children after translating `title`, `description`, and `ctaText`. */
  replacements?: TextReplacements;
  /** Hide the close (X) button, making the card non-dismissible. */
  hideCloseButton?: boolean;
  /** Render the close (X) as a round muted Button instead of the plain icon. */
  mutedCloseButton?: boolean;
}

export const RecommendationCard = (props: RecommendationCardProps) => {
  const {
    title,
    description,
    details,
    svgIcon,
    ctaText,
    ctaIcon,
    ctaOnClick,
    noBorder = false,
    isClosed: isClosedProp,
    onClose,
    useAiGlow = false,
    replacements,
    hideCloseButton = false,
    mutedCloseButton = false,
  } = props;

  const [isClosed, setIsClosed] = useState(isClosedProp ?? false);

  const handleClose = () => {
    setIsClosed(true);
    onClose && onClose();
  };

  const card = isClosed ? (
    <ClosedRecommendationCard
      title={title}
      ctaText={ctaText}
      ctaIcon={ctaIcon}
      ctaOnClick={ctaOnClick}
      noBorder={noBorder}
      details={details}
      replacements={replacements}
    />
  ) : (
    <OpenRecommendationCard
      title={title}
      description={description}
      details={details}
      svgIcon={svgIcon}
      ctaText={ctaText}
      ctaIcon={ctaIcon}
      ctaOnClick={ctaOnClick}
      noBorder={noBorder}
      onClose={handleClose}
      replacements={replacements}
      hideCloseButton={hideCloseButton}
      mutedCloseButton={mutedCloseButton}
    />
  );

  return useAiGlow ? <AiGlow className={styles.aiGlow}>{card}</AiGlow> : card;
};
