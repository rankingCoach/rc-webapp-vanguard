import { classNames } from '@helpers/classNames';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import React from 'react';
import styles from './PulsingScore.module.scss';

export interface PulsingScoreProps {
  score: number;
  color: 'red' | 'yellow' | 'green';
  small?: boolean;
}

export const PulsingScore = (props: PulsingScoreProps) => {
  const { score, color, small } = props;

  return (
    <ComponentContainer
      className={classNames(
        styles.container,
        color === 'red' ? styles.low : color === 'yellow' ? styles.med : undefined,
        small && styles.small,
      )}
    >
      <Text
        color={'var(--fn-fg-on-dark, inherit)'}
        type={small ? TextTypes.heading4 : TextTypes.heading3}
        fontWeight={FontWeights.medium}
        textTight={true}
        translate={false}
      >
        {score + '%'}
      </Text>
    </ComponentContainer>
  );
};
