import { alignItemsCenter, dFlex, mr1 } from '@globalStyles';
import { classNames } from '@helpers/classNames';
import { AnimatedConditional } from '@vanguard/AnimatedConditional/AnimatedConditional';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { Icon } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import type { AssetsProp } from '../types';
import styles from './CallAsset.module.scss';

export interface CallAssetProps {
  assets?: AssetsProp;
  mobileView?: boolean;
}

export const CallAsset = ({ assets, mobileView = false }: CallAssetProps) => {
  const callAsset = assets?.assetsList.find((asset) => asset.type === 'call');
  if (!callAsset?.data) return null;

  const highlighted = assets?.highlightedProp === 'callPhoneNumber' && callAsset.id === assets.highlightedAssetId;

  return (
    <ComponentContainer className={classNames(dFlex, alignItemsCenter, mobileView && styles.callAssetContainer)}>
      <AnimatedConditional condition={mobileView}>
        <Icon className={mr1}>{IconNames.phone}</Icon>
      </AnimatedConditional>
      <Text
        type={TextTypes.textHelp}
        fontWeight={FontWeights.medium}
        className={highlighted ? styles.highlight : undefined}
        translate={false}
      >
        {(mobileView ? 'Call ' : '') + callAsset.data.callPhoneNumber}
      </Text>
    </ComponentContainer>
  );
};
