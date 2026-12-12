import styles from './CarouselSection.module.scss';
import { LandingCta, LandingPageLayout } from '@common/LandingPage/landingPage.types';
import { SectionHeader, SectionHeaderProps } from '@common/LandingPage/SectionHeader/SectionHeader';
import { PageSection, PageSectionBackground } from '@common/PageSection/PageSection';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { IconNames } from '@vanguard/Icon/IconNames';
import { SlideCarousel } from '@vanguard/SlideCarousel/SlideCarousel';
import { TextTypes } from '@vanguard/Text/Text';
import React from 'react';
import { CarouselBulletsPill } from './CarouselBulletsPill/CarouselBulletsPill';
import { CarouselCard, CarouselCardProps } from './CarouselCard/CarouselCard';

export interface CarouselSectionProps extends SectionHeaderProps {
  items: CarouselCardProps[];
  cta?: LandingCta;
  background?: PageSectionBackground;
  /** `cards`: on the page background, the slides as surface cards and the bullets on a surface pill. */
  layout?: LandingPageLayout;
}

export const CarouselSection = (props: CarouselSectionProps) => {
  const { title, subtitle, items, cta, alignment = 'center', background, layout = 'panel' } = props;
  const isCardsLayout = layout === 'cards';

  return (
    <PageSection
      background={isCardsLayout ? PageSectionBackground.transparent : background}
      noDefaultPadding={isCardsLayout}
      className={isCardsLayout ? styles.cardsSection : undefined}
    >
      <div className={styles.carouselSection}>
        <SectionHeader title={title} titleType={TextTypes.heading4} subtitle={subtitle} alignment={alignment} />
        <div className={styles.carouselWrapper}>
          <SlideCarousel
            hasArrows={true}
            hasBullets={true}
            arrowPlacement={'outside'}
            bulletPlacement={'below'}
            BulletsComponent={isCardsLayout ? CarouselBulletsPill : undefined}
            BulletComponent={({ isActive, onClick }) => (
              <li
                onClick={onClick}
                className={styles.bullet}
                style={{
                  width: isActive ? '40px' : '8px',
                  background: isActive
                    ? 'var(--fn-fg-lightest, var(--landing-carousel-active-bullet))'
                    : 'var(--fn-divider-gl, var(--landing-carousel-inactive-bullet))',
                }}
              />
            )}
          >
            {items.map((item, index) => (
              <CarouselCard key={index} {...item} layout={layout} />
            ))}
          </SlideCarousel>
        </div>
        {cta && (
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
        )}
      </div>
    </PageSection>
  );
};
