import styles from './StatsCard.module.scss';
import { useDynamicImport } from '@custom-hooks/use-dynamic-import/use-dynamic-import';
import { classNames } from '@helpers/classNames';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import React from 'react';

export type StatsCardImagePosition = 'top' | 'bottom';

export interface StatsCardProps {
  title: string;
  subtitle: string;
  svg: string;
  imagePosition?: StatsCardImagePosition;
  imageBleed?: boolean;
}

export const StatsCard = (props: StatsCardProps) => {
  const { title, subtitle, svg, imagePosition = 'bottom', imageBleed = false } = props;
  const { SvgIcon } = useDynamicImport(svg);

  return (
    <div
      className={classNames(
        styles.statsCard,
        imagePosition === 'top' && styles.imageTop,
        imageBleed && styles.imageBleed,
      )}
    >
      <div className={styles.content}>
        <Text type={TextTypes.heading3} fontWeight={FontWeights.bold} color={'var(--fn-fg-on-dark, var(--landing-stats-ink))'}>
          {title}
        </Text>
        <Text type={TextTypes.textIntro} color={'var(--fn-fg-on-dark, var(--landing-stats-ink))'}>
          {subtitle}
        </Text>
      </div>
      <div className={styles.illustration}>
        <img src={SvgIcon} alt={title} />
      </div>
    </div>
  );
};
