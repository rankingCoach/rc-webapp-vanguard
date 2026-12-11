import { TextIcon } from '@common/TextIcon/TextIcon';
import { IconNames } from '@vanguard/Icon/IconNames';
import React from 'react';

import styles from './RecommendationCard.module.scss';

export interface RecommendationDetailsProps {
  details: React.ReactNode;
  onClose: () => void;
}

export const RecommendationDetails = ({ details, onClose }: RecommendationDetailsProps) => {
  return (
    <div className={styles.detailsContainer}>
      {details}

      <div data-slot={'recommendation-card-toggle'} className={styles.learnMoreButton} onClick={onClose}>
        <TextIcon icon={IconNames.visibilityOff} textColor="--fn-fg-on-dark" iconColor="--fn-fg-on-dark">
          Close
        </TextIcon>
      </div>
    </div>
  );
};
