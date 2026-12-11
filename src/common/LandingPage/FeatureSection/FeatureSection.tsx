import styles from './FeatureSection.module.scss';
import { LandingCta } from '@common/LandingPage/landingPage.types';
import { SectionHeader, SectionHeaderProps } from '@common/LandingPage/SectionHeader/SectionHeader';
import { PageSection, PageSectionBackground } from '@common/PageSection/PageSection';
import { useDynamicImport } from '@custom-hooks/use-dynamic-import/use-dynamic-import';
import { classNames } from '@helpers/classNames';
import { Accordion } from '@vanguard/Accordion/Accordion';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Render } from '@vanguard/Render/Render';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import React, { useEffect, useState } from 'react';

export interface FeatureSectionItem {
  title: string;
  content: string;
  /** Path relative to `/assets/`, extension optional (defaults to `.svg`). E.g. `"features/ai-posts"`. */
  svg: string;
}

export interface FeatureSectionProps extends SectionHeaderProps {
  items: FeatureSectionItem[];
  cta?: LandingCta;
  index?: number;
  background?: PageSectionBackground;
}

const ACCORDION_BASE_STYLE = {
  background: 'rgba(var(--fn-fg-rgb), 0.02)',
  padding: '0px 16px 0 24px',
  borderRadius: 32,
};

const ACCORDION_SUMMARY_STYLE = {
  display: 'flex',
  justifyContent: 'space-between',
};

export const FeatureSection = (props: FeatureSectionProps) => {
  const {
    title,
    subtitle,
    items,
    cta,
    index = 0,
    background = PageSectionBackground.functionalBg,
    titleType,
    subtitleType,
  } = props;
  const isReversed = index % 2 === 1;
  const [activeIndex, setActiveIndex] = useState<number>(0);

  useEffect(() => {
    if (activeIndex >= items.length) {
      setActiveIndex(0);
    }
  }, [items.length, activeIndex]);

  const handleAccordionChange = (index: number) => (expanded: boolean) => {
    if (expanded) {
      setActiveIndex(index);
    }
  };

  const activeItem = items[activeIndex];

  return (
    <PageSection className={styles.wrapper} background={background}>
      <div className={styles.featureSection}>
        <SectionHeader title={title} subtitle={subtitle} titleType={titleType} subtitleType={subtitleType} />

        <div className={classNames(styles.content, isReversed && styles.reversed)}>
          <div className={styles.items}>
            {items.map((item, index) => {
              const isActive = activeIndex === index;

              return (
                <div key={index} className={styles.accordionWrapper}>
                  <Accordion
                    variant={'outlined'}
                    disableGutters
                    expanded={isActive}
                    disabled={isActive}
                    accordionId={`feature-${index}`}
                    summaryChildren={
                      <Text fontWeight={isActive ? FontWeights.bold : FontWeights.regular} type={TextTypes.textIntro}>
                        {item.title}
                      </Text>
                    }
                    detailsChildren={
                      <div className={styles.accordionContent}>
                        <Text>{item.content}</Text>
                      </div>
                    }
                    onExpandedChange={handleAccordionChange(index)}
                    baseCustomStyle={ACCORDION_BASE_STYLE}
                    summaryCustomStyle={ACCORDION_SUMMARY_STYLE}
                  />
                </div>
              );
            })}
          </div>

          <FeatureImage key={activeIndex} item={activeItem} />
        </div>

        <Render if={!!cta}>
          <Button
            type={cta?.type ?? ButtonTypes.primary}
            size={cta?.type === ButtonTypes.muted ? undefined : ButtonSizes.extraLarge}
            icon={cta?.icon ?? IconNames.arrowRight}
            iconPosition={cta?.iconPosition ?? 'right'}
            rounded={cta?.rounded ?? true}
            onClick={cta?.onClick}
          >
            {cta?.label}
          </Button>
        </Render>
      </div>
    </PageSection>
  );
};

const FeatureImage = ({ item }: { item: FeatureSectionItem }) => {
  const { SvgIcon } = useDynamicImport(item.svg);

  return <img src={SvgIcon} alt={item.title} className={styles.img} />;
};
