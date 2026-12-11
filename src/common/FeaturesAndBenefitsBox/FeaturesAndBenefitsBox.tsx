import styles from './FeaturesAndBenefitsBox.module.scss';
import { classNames } from '@helpers/classNames';
import { ListElementSchema } from '@vanguard/List/List';
import { Text } from '@vanguard/Text/Text';
import React from 'react';

export type FeaturesAndBenefitsBoxProps = {
  featuresList?: ListElementSchema[];
};

export const FeaturesAndBenefitsBox = (props: FeaturesAndBenefitsBoxProps) => {
  const { featuresList } = props;

  return (
    <div data-slot={'features-and-benefits-box'} className={classNames(styles.featuresGrid)}>
      {featuresList?.map((featureElement, index) => {
        return (
          <div key={index} className={classNames(styles.featureItem)}>
            {featureElement.iconElement && featureElement.iconElement}
            <Text>{featureElement.content}</Text>
          </div>
        );
      })}
    </div>
  );
};
