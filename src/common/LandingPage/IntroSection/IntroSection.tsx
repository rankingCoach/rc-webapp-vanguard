import styles from './IntroSection.module.scss';
import { LandingPageLayout } from '@common/LandingPage/landingPage.types';
import { SectionHeader, SectionHeaderProps } from '@common/LandingPage/SectionHeader/SectionHeader';
import { PageSection, PageSectionBackground } from '@common/PageSection/PageSection';
import { classNames } from '@helpers/classNames';
import { Icon } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Render } from '@vanguard/Render/Render';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import React from 'react';

export interface IntroSectionItem {
  icon: IconNames;
  title: string;
  description: string;
  iconFillColor: string;
}

export type IntroSectionProps = {
  items: IntroSectionItem[];
  cardStyle?: boolean;
  background?: PageSectionBackground;
  /** `cards`: on the page background, `cardStyle` items as surface cards. */
  layout?: LandingPageLayout;
} & Omit<SectionHeaderProps, 'title'> & { title?: string };

export const IntroSection = (props: IntroSectionProps) => {
  const {
    title,
    subtitle,
    items,
    cardStyle,
    background = PageSectionBackground.functionalBg,
    layout = 'panel',
  } = props;
  const isCardsLayout = layout === 'cards';

  return (
    <PageSection
      background={isCardsLayout ? PageSectionBackground.transparent : background}
      noDefaultPadding={isCardsLayout}
      className={isCardsLayout ? classNames(styles.topGlow, styles.cardsSection) : undefined}
    >
      <div
        className={classNames(
          styles.introSection,
          isCardsLayout && styles.cardsLayout,
          cardStyle && styles.cardVariant,
          cardStyle && isCardsLayout && styles.surfaceCards,
        )}
      >
        <Render if={!!title}>
          <SectionHeader title={title ?? ''} subtitle={subtitle} />
        </Render>
        <div className={styles.items}>
          {items.map((item, index) => (
            <div key={index} className={styles.item}>
              <Icon hasCircle={true} fillColor={item.iconFillColor} color={'--fn-fg-on-dark'}>
                {item.icon}
              </Icon>
              <Text
                fontWeight={FontWeights.bold}
                textAlign={'center'}
                color={'var(--fn-fg)'}
                type={TextTypes.textIntro}
              >
                {item.title}
              </Text>
              <Text textAlign={'center'} color={'var(--fn-fg-light)'} type={TextTypes.text}>
                {item.description}
              </Text>
            </div>
          ))}
        </div>
      </div>
    </PageSection>
  );
};
