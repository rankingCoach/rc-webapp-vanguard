import './Tag.scss';

import styles from './Tag.module.scss';
import { classNames } from '@helpers/classNames';
import { dataFlag } from '@helpers/data-attributes';
import { useIsDefaultVanguardLook } from '@helpers/is-design-language';
import { translationService } from '@services/translation.service';
import { Icon } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Popover } from '@vanguard/Popover/Popover';
import { Render } from '@vanguard/Render/Render';
import { TagType } from '@vanguard/TagList/Tag/TagType.enum';
import React from 'react';
import { keyboardButton } from '../../../primitives/react/ButtonBase/keyboard-button';

import { ComponentContainer } from '../../ComponentContainer/ComponentContainer';
import { FontWeights, Text, TextProps, TextTypes } from '../../Text/Text';

export type TagVariant = 'chip' | 'tag' | 'chip-filled';

export interface TagProps {
  id?: number | string;
  text?: string;
  type?: TagType;
  textColor?: string;
  /** `chip-filled`: the small filled chip (24px, muted fill, 12px medium text, not uppercase). */
  variant?: TagVariant;
  active?: boolean;
  hidden?: boolean;
  hasDeleteBtn?: boolean;
  popoverMessage?: string;
  deleteBtnCallback?: (id?: number | string) => void;
  hasInnerElement?: boolean;
  innerElement?: React.ReactNode;
}

export const Tag = (props: TagProps) => {
  const {
    id,
    text,
    type = 'tag-default',
    hasDeleteBtn,
    deleteBtnCallback,
    popoverMessage,
    variant = 'tag',
    active,
    hidden = false,
    textColor,
    hasInnerElement,
    innerElement,
  } = props;
  const hasPillStyle = variant === 'tag' && !hasDeleteBtn && (type === 'tag-default' || type === 'tag-primary');
  const defaultLook = useIsDefaultVanguardLook();
  const pillLabelProps: Partial<TextProps> =
    hasPillStyle && defaultLook
      ? {
          type: TextTypes.textCaption,
          fontWeight: FontWeights.medium,
          color: textColor || 'var(--vanguard-tag-label-ink, var(--vgk-role-fg-muted))',
        }
      : {};

  /**
   * Apply Popover
   */
  function applyPopover(children: React.ReactElement) {
    if (popoverMessage) {
      return (
        <Popover message={popoverMessage} wrapChildren={false} maxWidth={'512px'}>
          {children}
        </Popover>
      );
    }
    return children;
  }

  /**
   * Return View
   */
  return (
    <ComponentContainer data-slot={'tag-container'} className={classNames('Tag-container', hidden ? 'hidden' : '')}>
      {applyPopover(
        <div data-slot={'tag'} data-selected={dataFlag(active)} data-variant={variant} data-type={type} className={`${variant} ${type}`} style={active ? { opacity: '1' } : {}}>
          <Text
            color={textColor}
            fontWeight={variant === 'chip-filled' ? FontWeights.medium : undefined}
            translate={false}
            display={hasPillStyle ? 'block' : undefined}
            {...pillLabelProps}
          >
            {text}
          </Text>
          <Render if={hasInnerElement}>
            <div data-slot={'tag-content'} className={styles.content}>{innerElement}</div>
          </Render>
          {hasDeleteBtn && (
            <div
              data-slot={'tag-delete'}
              className={'tag-btn-delete'}
              role="button"
              tabIndex={deleteBtnCallback ? 0 : -1}
              aria-disabled={deleteBtnCallback ? undefined : true}
              aria-label={translationService.get(text ? 'Remove %tag%' : 'Remove tag', { tag: text ?? '' }).value}
              {...(deleteBtnCallback ? keyboardButton : undefined)}
              onClick={() => {
                // @todo Move delete event to the Tag itself??
                deleteBtnCallback && deleteBtnCallback(id);
              }}
            >
              <Icon forceSize={16} color={'inherit'} hoverColor={'inherit'}>
                {IconNames.close}
              </Icon>
            </div>
          )}
        </div>,
      )}
    </ComponentContainer>
  );
};
