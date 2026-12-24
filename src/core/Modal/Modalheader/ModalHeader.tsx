import './ModalHeader.scss';

import { translationService } from '@services/translation.service';
import { classNames } from '@helpers/classNames';
import { AnimatedConditional } from '@vanguard/AnimatedConditional/AnimatedConditional';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { Icon, IconSize } from '@vanguard/Icon/Icon';
import { FontWeights, Text, TextReplacements, TextTypes } from '@vanguard/Text/Text';
import { useVanguardBehaviour } from '../../../vanguard-config/vanguard-config-context';
import React, { useCallback, useContext } from 'react';

import { IconNames } from '../../Icon/IconNames';
import { ModalCloseContext } from '../ModalCloseContext';
import { ModalResponse } from '../ModalResponse';
import { getModalTitleProps, withModalTitleProps } from './modal-title-props';

export type ModalType = 'danger' | 'info' | 'warn' | 'success' | 'default';

export interface ModalHeaderProps {
  type?: ModalType;
  title?: string;
  titleTextType?: TextTypes;
  children?: React.ReactNode;
  /**
   * @deprecated The close button is now managed by `<Modal>`. Pass `onClose`
   * to `<Modal>` instead of `closeFn` to `<ModalHeader>`. Kept for backwards
   * compatibility.
   */
  closeFn?: (response?: ModalResponse<any>) => void;
  className?: string;
  /**
   * @deprecated Use `<Modal hideCloseButtonOnMobile />`. The modal now owns its
   * close button. Kept for backwards compatibility.
   */
  hideCloseButtonOnMobile?: boolean;
  /**
   * @deprecated Use `<Modal showCloseButton={false} />` (or simply omit
   * `onClose`). The modal now owns its close button. Kept for backwards
   * compatibility.
   */
  hideHeaderCloseBtn?: boolean;
  hideTypeIcon?: boolean;
  replacements?: TextReplacements;
}

export const ModalHeader = (props: ModalHeaderProps) => {
  const managedClose = useContext(ModalCloseContext);
  const {
    children,
    closeFn,
    className,
    type = 'default',
    hideCloseButtonOnMobile = managedClose !== 'hidden-by-css',
    hideHeaderCloseBtn = false,
    hideTypeIcon = false,
    title,
    titleTextType = TextTypes.heading3,
    replacements,
  } = props;

  const showIconCircle = useVanguardBehaviour('modal.headerIconCircle');
  const getHeaderData = useCallback(
    (type?: ModalType) => {
      switch (type) {
        case 'danger':
          return {
            color: 'var(--e500)',
            borderRadius: 8,
            icon: (
              <Icon type={IconSize.small} color={'--e500'} hasCircle={showIconCircle}>
                {IconNames.exclamation}
              </Icon>
            ),
          };
        case 'warn':
          return {
            color: 'var(--w500)',
            borderRadius: 8,
            icon: (
              <Icon type={IconSize.large} color={'--w500'} hasCircle={false}>
                {IconNames.warning}
              </Icon>
            ),
          };
        case 'success':
          return {
            color: 'var(--s500)',
            borderRadius: 8,
            icon: (
              <Icon type={IconSize.small} color={'--s500'} hasCircle={showIconCircle}>
                {IconNames.check}
              </Icon>
            ),
          };
        case 'info':
          return {
            color: 'var(--p500)',
            borderRadius: 8,
            icon: (
              <Icon type={IconSize.small} color={'--p500'} hasCircle={showIconCircle}>
                {IconNames.info}
              </Icon>
            ),
          };
        default:
          return {
            color: 'transparent',
            icon: null,
          };
      }
    },
    [showIconCircle],
  );

  const { color, borderRadius, icon } = getHeaderData(type);

  return (
    <div
      key={type}
      data-slot={'modal-header'}
      data-type={type}
      className={classNames('modal-header', className)}
      style={{ borderTop: `var(--vgk-modal-header-border-width, 0) solid ${color}`, borderRadius }}
    >
      <div data-slot={'modal-header-title'} className={'modal-header-title-container'}>
        <AnimatedConditional condition={type !== 'default' && !hideTypeIcon}>
          <div data-slot={'modal-header-icon'} className={'modal-header-icon-container'}>{icon}</div>
        </AnimatedConditional>
        {/* Without a title there is no element: an empty one would add the container's gap above the children. */}
        {title ? (
          <Text fontWeight={FontWeights.bold} replacements={replacements} {...getModalTitleProps(titleTextType)}>
            {title}
          </Text>
        ) : null}
        {withModalTitleProps(children, !title)}
      </div>

      {!hideHeaderCloseBtn && managedClose !== 'visible' && closeFn && typeof closeFn === 'function' ? (
        <Button
          className={classNames(
            'modal-header-close-btn',
            hideCloseButtonOnMobile ? 'modal-header-close-btn-hidden-mobile' : '',
          )}
          testId={'modal-close-header-cta'}
          ariaLabel={translationService.get('Close').value}
          type={ButtonTypes.default}
          size={ButtonSizes.medium}
          iconLeft={IconNames.close}
          iconSize={IconSize.large}
          iconColor={'--n500'}
          iconHoverColor={'--n700'}
          onClick={() => closeFn()}
        />
      ) : null}
    </div>
  );
};
