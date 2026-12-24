import { useIsDefaultVanguardLook } from '@helpers/is-design-language';
import { TEXT_INK, TEXT_INK_LIGHT } from '@helpers/text-ink';
import { Button, ButtonProps, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { Icon, IconSize } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Render } from '@vanguard/Render/Render';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import React from 'react';

import styles from './ActionBarMessage.module.scss';

export type ActionBarMessageProps = {
  type: 'info' | 'success' | 'warning' | 'error';
  title?: string;
  description?: string;
  button?: {
    text: string;
    onClick: () => void;
    props?: ButtonProps;
  };
};

/**
 * Component
 */
export const ActionBarMessage = (props: ActionBarMessageProps) => {
  const { type, title, description, button } = props;
  const defaultLook = useIsDefaultVanguardLook();

  return (
    <ComponentContainer data-slot={'action-bar-message'} testId={'ActionBarMessage_Container'} className={styles.container}>
      <div data-slot={'action-bar-message-info'} className={styles.infoBox}>
        <div>
          <ActionBarMessageIcon type={type} />
        </div>

        <div>
          <Render if={!!title}>
            <Text
              type={TextTypes.textHelp}
              fontWeight={defaultLook ? FontWeights.medium : FontWeights.bold}
              color={TEXT_INK}
              display={'block'}
            >
              {title}
            </Text>
          </Render>

          <Render if={!!description}>
            <div data-slot={'action-bar-message-description'} className={styles.description}>
              <Text type={TextTypes.textHelp} color={TEXT_INK_LIGHT}>
                {description}
              </Text>
            </div>
          </Render>
        </div>
      </div>

      <Render if={!!button}>
        <Button
          iconRight={IconNames.arrowRight}
          size={button?.props?.type === ButtonTypes.muted ? ButtonSizes.medium : ButtonSizes.extraLarge}
          onClick={button?.onClick}
          {...button?.props}
        >
          {button?.text}
        </Button>
      </Render>
    </ComponentContainer>
  );
};

/**
 * Icon Component
 */
const ActionBarMessageIcon = ({ type }: Pick<ActionBarMessageProps, 'type'>) => {
  if (type === 'info') {
    return (
      <Icon type={IconSize.small} hasCircle={false} color={'--p500'}>
        {IconNames.info}
      </Icon>
    );
  }

  if (type === 'success') {
    return (
      <Icon type={IconSize.small} hasCircle={false} color={'--s500'}>
        {IconNames.check}
      </Icon>
    );
  }

  if (type === 'warning') {
    return (
      <Icon type={IconSize.large} hasCircle={false} color={'--w500'}>
        {IconNames.warning}
      </Icon>
    );
  }

  if (type === 'error') {
    return (
      <Icon type={IconSize.small} hasCircle={false} color={'--e500'}>
        {IconNames.exclamation}
      </Icon>
    );
  }

  console.error('ERROR | ActionBarMessageIcon | Unhandled type: ', type);
  return null;
};
