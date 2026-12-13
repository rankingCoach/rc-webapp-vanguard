import { useFormatNumberWithCurrency } from '@custom-hooks/use-format-number-with-currency';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import React from 'react';
import SVG from 'react-inlinesvg';

import Trigger from './images/Trigger.svg';
import styles from './SpendingForecastSection.module.scss';

export interface SpendingForecastSectionProps {
  budgetSelected: number;
}

export const SpendingForecastSection = (props: SpendingForecastSectionProps) => {
  const { budgetSelected } = props;
  const formatNumberWithCurrency = useFormatNumberWithCurrency();

  return (
    <ComponentContainer>
      <div className={styles.spendingForecastContainer}>
        <div>
          <SVG width="56" height="56" src={Trigger} />
        </div>
        <div className={styles.forecastDetails}>
          <Text testId="title" className={styles.forecastTitle} fontWeight={FontWeights.medium} type={TextTypes.textHelp}>
            Spending forecast
          </Text>
          <Text
            testId="description"
            type={TextTypes.textCaption}
            replacements={{
              budget_selected: formatNumberWithCurrency(budgetSelected),
              monthly_budget: formatNumberWithCurrency(budgetSelected * 30),
            }}
          >
            Based on your set daily budget (%budget_selected%), we forecast that you will spend a maximum of
            %monthly_budget% per month. You will be charged depending on your actual spending at your next billing.
          </Text>
        </div>
      </div>
    </ComponentContainer>
  );
};
