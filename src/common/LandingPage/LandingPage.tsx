import styles from './LandingPage.module.scss';
import { classNames } from '@helpers/classNames';
import React from 'react';
import { CarouselSection, CarouselSectionProps } from './CarouselSection/CarouselSection';
import { FeatureSection, FeatureSectionProps } from './FeatureSection/FeatureSection';
import { FinalCTA, FinalCTAProps } from './FinalCTA/FinalCTA';
import { Hero, HeroProps } from './Hero/Hero';
import { IntroSection, IntroSectionProps } from './IntroSection/IntroSection';
import { LandingPageLayout } from './landingPage.types';
import { StatsSection, StatsSectionProps } from './StatsSection/StatsSection';

export interface LandingPageProps {
  hero: HeroProps;
  intro?: IntroSectionProps;
  features?: FeatureSectionProps[];
  finalCTA?: FinalCTAProps;
  carousel?: CarouselSectionProps;
  stats?: StatsSectionProps;
  layout?: LandingPageLayout;
}

export const LandingPage = (props: LandingPageProps) => {
  const { hero, intro, features, finalCTA, carousel, stats, layout = 'panel' } = props;

  return (
    <div
      data-slot={'landing-page'}
      className={classNames(styles.landingPage, layout === 'cards' && styles.cardsLayout)}
    >
      <Hero {...hero} layout={layout} />

      {intro && <IntroSection {...intro} layout={layout} />}

      {features?.map((feature, index) => (
        <FeatureSection key={`feature-${feature.title}-${index}`} {...feature} index={index} />
      ))}

      {carousel && <CarouselSection {...carousel} layout={layout} />}

      {stats && <StatsSection {...stats} layout={layout} />}

      {finalCTA && <FinalCTA {...finalCTA} />}
    </div>
  );
};
