import styles from './CompetitorsMapInfoBox.module.scss';
import { useFormatNumberInLocale } from '@custom-hooks/use-format-number-in-locale';
import { parseCssVariable } from '@helpers/css-variables-parser';
import React from 'react';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { Star } from '@vanguard/StarRating/Star/Star';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';

export interface CompetitorsMapMarkerLabelProps {
  title: string;
  ratingScore: number;
  ratingCount: number;
  color?: string;
}

export const CompetitorsMapInfoBox = (props: CompetitorsMapMarkerLabelProps) => {
  const { title, ratingScore, color, ratingCount } = props;
  // The star average in the app's number locale ("4,8" on a German page).
  const { format } = useFormatNumberInLocale();
  return (
    <ComponentContainer className={styles.competitorMapMarkerContainer}>
      <Text fontWeight={FontWeights.bold} type={TextTypes.textHelp}>
        {title}
      </Text>

      <div className={styles.rating}>
        <span className={styles.score} data-testid={'competitors-map-info-box-rating'}>
          {ratingScore === 0 ? '-' : format(ratingScore, 1, 1)}
        </span>
        <Star value={1} color={parseCssVariable(color)} size={14} />
        <span className={styles.count}>{'(' + ratingCount + ')'}</span>
      </div>
    </ComponentContainer>
  );
};
