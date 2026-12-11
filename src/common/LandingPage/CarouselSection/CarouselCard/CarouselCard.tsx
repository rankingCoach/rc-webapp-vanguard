import styles from './CarouselCard.module.scss';
import { LandingPageLayout } from '@common/LandingPage/landingPage.types';
import { TextIcon } from '@common/TextIcon/TextIcon';
import { useDynamicImport } from '@custom-hooks/use-dynamic-import/use-dynamic-import';
import { classNames } from '@helpers/classNames';
import { IconNames } from '@vanguard/Icon/IconNames';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import React from 'react';

export interface CarouselCardProps {
  svg: string;
  category: string;
  headline: string;
  description: string;
  features?: string[];
  /** `cards`: a surface card instead of the tinted gradient tile. */
  layout?: LandingPageLayout;
}

export const CarouselCard = (props: CarouselCardProps) => {
  const { svg, category, headline, description, features, layout = 'panel' } = props;
  const { SvgIcon } = useDynamicImport(svg);

  return (
    <div className={classNames(styles.carouselCard, layout === 'cards' && styles.surfaceCard)}>
      <div className={styles.thumbnail}>
        <img src={SvgIcon} alt={headline} />
      </div>
      <div className={styles.content}>
        <Text color={'var(--fn-fg-lightest)'}>{category}</Text>
        <Text type={TextTypes.textIntro} fontWeight={FontWeights.bold}>
          {headline}
        </Text>
        <Text type={TextTypes.textHelp}>{description}</Text>
        {!!features?.length && (
          <div className={styles.features}>
            {features.map((feature) => (
              <TextIcon
                key={feature}
                icon={IconNames.check}
                iconHasCircle
                iconCircleSize={20}
                iconFillColor={'var(--s400)'}
                iconColor={'--fn-fg-on-dark'}
                textType={TextTypes.textHelp}
              >
                {feature}
              </TextIcon>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
