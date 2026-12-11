import styles from './CarouselBulletsPill.module.scss';
import { SlideCarouselProps } from '@vanguard/SlideCarousel';
import React from 'react';

// Vanguard does not export the props of its bullets wrapper.
type CarouselBulletsPillProps = Parameters<NonNullable<SlideCarouselProps['BulletsComponent']>>[0];

/** SlideCarousel `BulletsComponent` of the cards layout: the bullets centered on a surface pill below the slides. */
export const CarouselBulletsPill = (props: CarouselBulletsPillProps) => {
  const { children } = props;

  return (
    <div className={styles.row}>
      <div className={styles.pill}>{children}</div>
    </div>
  );
};
