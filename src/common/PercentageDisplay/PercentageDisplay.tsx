import { alignItemsBaseline, dFlex } from '@globalStyles';
import { classNames } from '@helpers/classNames';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';

export type PercentageDisplaySize = 'large' | 'medium' | 'small';

export interface PercentageDisplayProps {
  percentage: number;
  color?: string;
  secondaryColor?: string;
  size: PercentageDisplaySize;
}

const sizeMap = {
  large: {
    percentageType: TextTypes.heading1,
    totalType: TextTypes.textIntro,
  },
  medium: {
    percentageType: TextTypes.heading4,
    totalType: TextTypes.text,
  },
  small: {
    percentageType: TextTypes.textIntro,
    totalType: TextTypes.textHelp,
  },
};

export const PercentageDisplay = (props: PercentageDisplayProps) => {
  const { percentage, color = 'var(--fn-bg)', secondaryColor = 'var(--fn-fg-lightest)', size } = props;
  const { percentageType, totalType } = sizeMap[size];

  return (
    <div className={classNames(dFlex, alignItemsBaseline)}>
      <Text type={percentageType} fontWeight={FontWeights.bold} color={color} translate={false}>
        {percentage}
      </Text>
      <Text type={totalType} fontWeight={FontWeights.regular} color={secondaryColor} translate={false}>
        /100
      </Text>
    </div>
  );
};
