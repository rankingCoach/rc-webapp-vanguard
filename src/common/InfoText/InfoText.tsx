import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { Icon, IconSize } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Text, TextReplacements, TextTypes } from '@vanguard/Text/Text';
import React from 'react';

import styles from './InfoText.module.scss';

export interface InfoTextProps {
  title?: string;
  replacements?: TextReplacements;
  size?: IconSize;
  onClick?: () => void;
}

export const InfoText = (props: InfoTextProps) => {
  const { title, replacements, size = IconSize.large, onClick } = props;

  return (
    <ComponentContainer data-slot={'info-text-container'}>
      <div data-slot={'info-text'} className={styles.container} onClick={onClick ? onClick : () => {}}>
        <Icon
          color={'--fn-fg-lightest'}
          hasCircle={true}
          fillColor={'rgba(var(--n300-rgb), 0.15)'}
          type={size}
          className={styles.icon}
        >
          {IconNames.info}
        </Icon>
        <Text type={TextTypes.text} color={'--fn-fg-light'} translate={true} replacements={replacements}>
          {title}
        </Text>
      </div>
    </ComponentContainer>
  );
};
