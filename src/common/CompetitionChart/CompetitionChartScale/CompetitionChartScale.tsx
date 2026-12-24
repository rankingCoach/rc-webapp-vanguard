import styles from './CompetitionChartScale.module.scss';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { StarRating } from '@vanguard/StarRating/StarRating';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import React from 'react';

export type CompetitionChartScaleProps = {
  isMobile?: boolean;
  virtualizeFn: (x: number) => number;
};

export const CompetitionChartScale = (props: CompetitionChartScaleProps) => {
  const { isMobile, virtualizeFn } = props;
  const segments = [virtualizeFn(1), virtualizeFn(2), virtualizeFn(3), virtualizeFn(4), virtualizeFn(5)];
  const lastSegment = segments[4];

  return (
    <ComponentContainer
      className={styles.container}
      testId={'CompetitionChartScale_Container'}
      style={isMobile ? { height: '100%' } : {}}
    >
      {segments.map((value, index) => {
        return (
          <div
            key={index}
            className={styles.point}
            style={
              isMobile
                ? {
                    top: `calc((100%/${lastSegment - 1}) * ${value} - calc(100%/${lastSegment - 1}))`,
                  }
                : {
                    bottom: -4,
                    left: `calc((100%/${lastSegment - 1}) * ${value} - calc(100%/${lastSegment - 1}))`,
                  }
            }
          >
            <div className={isMobile ? styles.gridMobile : styles.grid} />
            <div className={isMobile ? styles.mobileStar : styles.star}>
              <Text fontWeight={FontWeights.bold} translate={false} type={TextTypes.textIntro}>
                {index + 1}
              </Text>
              <StarRating value={1} maxNumberOfStars={1} color="currentColor" size={21} />
            </div>
          </div>
        );
      })}
    </ComponentContainer>
  );
};
