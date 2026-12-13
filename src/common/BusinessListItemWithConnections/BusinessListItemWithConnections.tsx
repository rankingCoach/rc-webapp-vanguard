import { TextIcon } from '@common/TextIcon/TextIcon';
import layoutStyles from "./BusinessListItemWithConnections.module.scss";
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { IconSize } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import React from 'react';

export type BusinessListWithConnectionsProps = {
  title?: string;
  category?: string;
  address?: string;
  website?: string;
  btnType?: ButtonTypes;
  connectCallbackClick?: () => void;
  isButtonLoading?: boolean;
  isButtonDisabled?: boolean;
};

export const BusinessListItemWithConnections = (props: BusinessListWithConnectionsProps) => {
  const {
    title,
    category,
    isButtonLoading,
    isButtonDisabled = false,
    connectCallbackClick,
    address,
    website,
    btnType,
  } = props;

  return (
    <ComponentContainer data-slot={'business-list-item-with-connections-container'}>
      <div data-slot={'business-list-item-with-connections'} className={layoutStyles.businessRow}>
        <div data-slot={'business-list-item-with-connections-details'} className={layoutStyles.details}>
          <Text type={TextTypes.textIntro} fontWeight={FontWeights.bold} className={layoutStyles.businessTitle}>
            {title}
          </Text>

          {category && (
            <TextIcon iconSize={IconSize.small} icon={IconNames.business} verticalAlign={'start'}>
              {category}
            </TextIcon>
          )}

          {address && (
            <TextIcon iconSize={IconSize.small} icon={IconNames.location} verticalAlign={'start'}>
              {address}
            </TextIcon>
          )}

          {website && (
            <TextIcon iconSize={IconSize.small} icon={IconNames.language} verticalAlign={'start'}>
              {website}
            </TextIcon>
          )}
        </div>

        {connectCallbackClick && (
          <Button
            disabled={isButtonDisabled}
            isLoading={isButtonLoading}
            onClick={connectCallbackClick}
            {...(btnType === ButtonTypes.muted
              ? ({ type: ButtonTypes.muted, size: ButtonSizes.extraLarge } as const)
              : ({ type: btnType ?? ButtonTypes.primary, size: ButtonSizes.extraLarge } as const))}
            iconRight={IconNames.arrowRight}
          >
            {'Connect'}
          </Button>
        )}
      </div>
    </ComponentContainer>
  );
};
