import './Label.module.scss';

import { FontWeights, Text, TextReplacements } from '@vanguard/Text/Text';
import React from 'react';

export interface LabelProps {
  value: string | undefined;
  replacements?: TextReplacements;
  fontWeight?: FontWeights;
}

export const Label = (props: LabelProps) => {
  const { value, replacements, fontWeight = FontWeights.bold } = props;

  return (
    <Text fontWeight={fontWeight} color={'var(--n700, var(--label-ink))'} replacements={replacements}>
      {value}
    </Text>
  );
};
