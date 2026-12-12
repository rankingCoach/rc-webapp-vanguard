import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import { StarRating } from '@vanguard/StarRating/StarRating';
import React from 'react';
import styles from './CompetitionChartScale.module.scss';
import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';

export type CompetitionChartScaleProps = {
  isMobile?: boolean;
  virtualizeFn: (x: number) => number;
};

export const CompetitionChartScale = (props: CompetitionChartScaleProps) => {
  const { isMobile, virtualizeFn } = props;
  const segments = [virtualizeFn(1), virtualizeFn(2), virtualizeFn(3), virtualizeFn(4), virtualizeFn(5)];
  const lastSegment = segments[4];
  // Design language (SWP-17 note 4): stars are gold, never a rank colour.
  const hasDesignLanguage = useHasDesignLanguageAttribute();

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
              <StarRating
                value={1}
                maxNumberOfStars={1}
                color={
                  hasDesignLanguage ? '--a2900' : index + 1 == 5 ? '--s400' : index + 1 == 4 ? '--a2900' : '--e500'
                }
                size={21}
              />
            </div>
          </div>
        );
      })}
    </ComponentContainer>
  );
};
