import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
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
  const designLanguage = useHasDesignLanguageAttribute();
  const titleStyle = designLanguage
    ? { style: { display: 'block', fontWeight: 'var(--vanguard-action-bar-title-weight, 500)' } }
    : {};
  return (
    <ComponentContainer data-slot={'action-bar-message'} testId={'ActionBarMessage_Container'} className={styles.container}>
      <div data-slot={'action-bar-message-info'} className={styles.infoBox}>
        <div>
          <ActionBarMessageIcon type={type} hasCircle={!designLanguage} />
        </div>

        <div>
          <Render if={!!title}>
            <Text type={TextTypes.text} fontWeight={FontWeights.medium} {...titleStyle}>
              {title}
            </Text>
          </Render>

          <Render if={!!description}>
            <div data-slot={'action-bar-message-description'} className={styles.description}>
              <Text type={TextTypes.textHelp}>{description}</Text>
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
const ActionBarMessageIcon = ({ type, hasCircle }: Pick<ActionBarMessageProps, 'type'> & { hasCircle: boolean }) => {

  if (type === 'info') {
    return (
      <Icon type={IconSize.small} hasCircle={hasCircle} fillColor={'--p100'} color={'--p500'}>
        {IconNames.info}
      </Icon>
    );
  }

  if (type === 'success') {
    return (
      <Icon type={IconSize.small} hasCircle={hasCircle} fillColor={'--s100'} color={'--s500'}>
        {IconNames.check}
      </Icon>
    );
  }

  if (type === 'warning') {
    return (
      <Icon type={IconSize.large} hasCircle={false} fillColor={'--w100'} color={'--w500'}>
        {IconNames.warning}
      </Icon>
    );
  }

  if (type === 'error') {
    return (
      <Icon type={IconSize.small} hasCircle={hasCircle} fillColor={'--e100'} color={'--e500'}>
        {IconNames.exclamation}
      </Icon>
    );
  }

  console.error('ERROR | ActionBarMessageIcon | Unhandled type: ', type);
  return null;
};
