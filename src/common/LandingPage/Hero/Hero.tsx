import styles from './Hero.module.scss';
import { RacetrackAnimation } from '@common/LandingPage/Hero/RacetrackAnimation/RacetrackAnimation';
import { LandingCta, LandingPageLayout } from '@common/LandingPage/landingPage.types';
import { SectionHeader, SectionHeaderProps } from '@common/LandingPage/SectionHeader/SectionHeader';
import { PageSection, PageSectionBackground, PageSectionRoundedEdges } from '@common/PageSection/PageSection';
import { classNames } from '@helpers/classNames';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Text, TextTypes } from '@vanguard/Text/Text';
import React from 'react';

export interface HeroProps extends SectionHeaderProps {
  cta: LandingCta;
  background?: PageSectionBackground;
  showRacetrack?: boolean;
  /** `cards`: on the page background instead of `background` (dark copy, primary CTA). */
  layout?: LandingPageLayout;
}

export const Hero = (props: HeroProps) => {
  const {
    badge,
    title,
    subtitle,
    cta,
    background: panelBackground,
    showRacetrack = false,
    badgeReplacements,
    titleType = TextTypes.display2,
    subtitleType,
    layout = 'panel',
  } = props;

  const isCardsLayout = layout === 'cards';
  const background = isCardsLayout ? PageSectionBackground.transparent : panelBackground;

  const isGradientPrimaryMesh = background === PageSectionBackground.gradientPrimaryMesh;
  const resolvedButtonType = cta.type ?? (isGradientPrimaryMesh ? ButtonTypes.muted : ButtonTypes.primary);

  return (
    <PageSection
      background={background}
      roundedEdges={PageSectionRoundedEdges.top}
      noDefaultPadding={isCardsLayout}
      className={classNames(styles.wrapper, isCardsLayout && styles.cardsSection)}
    >
      {showRacetrack && <RacetrackAnimation className={styles.racetrack} />}

      <div className={styles.hero}>
        <SectionHeader
          badge={badge}
          badgeVariant={isGradientPrimaryMesh ? 'primary' : 'info'}
          badgeReplacements={badgeReplacements}
          title={title}
          titleType={titleType}
          titleColor={isGradientPrimaryMesh ? 'var(--fn-fg-on-dark)' : 'var(--fn-fg)'}
          subtitle={subtitle}
          subtitleColor={isGradientPrimaryMesh ? 'var(--fn-fg-on-dark)' : 'var(--fn-fg-light)'}
          subtitleType={subtitleType}
        />
        <Button
          type={resolvedButtonType}
          size={cta.type === ButtonTypes.muted ? undefined : ButtonSizes.extraLarge}
          inverted={!cta.type && isGradientPrimaryMesh}
          onClick={cta.onClick}
          rounded={cta.rounded ?? true}
          icon={cta.icon ?? IconNames.arrowRight}
          iconPosition={cta.iconPosition ?? 'right'}
          isLoading={cta.isLoading}
          disabled={cta.disabled}
        >
          {cta.label}
        </Button>
        {cta.error && (
          <Text type={TextTypes.textHelp} color="var(--e500, var(--landing-cta-error-ink))">
            {cta.error}
          </Text>
        )}
      </div>
    </PageSection>
  );
};
