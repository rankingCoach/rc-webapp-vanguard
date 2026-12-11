import styles from './StatsSection.module.scss';
import { LandingCta, LandingPageLayout } from '@common/LandingPage/landingPage.types';
import { SectionHeader, SectionHeaderProps } from '@common/LandingPage/SectionHeader/SectionHeader';
import { PageSection, PageSectionBackground } from '@common/PageSection/PageSection';
import { classNames } from '@helpers/classNames';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Render } from '@vanguard/Render/Render';
import React from 'react';
import { StatsCard, StatsCardProps } from './StatsCard/StatsCard';

export interface StatsSectionProps extends SectionHeaderProps {
  items: StatsCardProps[];
  cta: LandingCta;
  /** `cards`: on the page background instead of the section panel. */
  layout?: LandingPageLayout;
}

export const StatsSection = (props: StatsSectionProps) => {
  const { title, subtitle, items, cta, layout = 'panel' } = props;
  const isCardsLayout = layout === 'cards';

  return (
    <PageSection
      background={isCardsLayout ? PageSectionBackground.transparent : undefined}
      noDefaultPadding={isCardsLayout}
      className={isCardsLayout ? styles.cardsSection : undefined}
    >
      <div className={classNames(styles.statsSection, isCardsLayout && styles.cardsLayout)}>
        <SectionHeader title={title} subtitle={subtitle} />
        <div className={styles.items}>
          {items.map((item, index) => (
            <StatsCard key={index} {...item} />
          ))}
        </div>
        <Button
          type={cta.type ?? ButtonTypes.primary}
          size={cta.type === ButtonTypes.muted ? undefined : ButtonSizes.extraLarge}
          icon={cta.icon ?? IconNames.arrowRight}
          iconPosition={cta.iconPosition ?? 'right'}
          rounded={cta.rounded ?? true}
          onClick={cta.onClick}
        >
          {cta.label}
        </Button>
      </div>
    </PageSection>
  );
};
