import './ModalFooter.scss';

import styles from './ModalFooter.module.scss';
import { classNames } from '@helpers/classNames';
import { AnimatedConditional } from '@vanguard/AnimatedConditional/AnimatedConditional';
import { Popover } from '@vanguard/Popover/Popover';
import { Render } from '@vanguard/Render/Render';
import { TextReplacements } from '@vanguard/Text/Text';
import React, { Dispatch, SetStateAction } from 'react';

import { Button, ButtonProps, ButtonShape, ButtonTypes } from '../../Button/Button';
import { getRowButtonTypeAndSize } from '../../Button/button-row-size';
import { ComponentContainer } from '../../ComponentContainer/ComponentContainer';
import { IconNames } from '../../Icon/IconNames';

export type ModalFooterAction = {
  cta: (change?: Dispatch<SetStateAction<number>>) => void;
  text: string;
  autogen?: boolean;
  hidden?: boolean;
  icon?: IconNames;
  iconPlacement?: 'left' | 'right';
  type?: ButtonTypes;
  replacements?: TextReplacements;
};

export type SubButtonProps = Pick<ButtonProps, 'isLoading' | 'disabled'>;

/**
 * Button sizes are owned by the footer: the `negative`, `neutral` and `positive` actions render at the same height
 * whatever their `type` (muted actions get `extraLarge`, the rest `medium`), so actions intentionally have no `size`.
 * Buttons passed as `children` are rendered as-is and sized by the consumer.
 */
export interface ModalFooterProps {
  children?: React.ReactNode;
  /** No visual effect since 5.0: the actions sit at the end in every look. Still written to `data-position`. */
  buttonsPosition?: 'start' | 'end' | 'between' | 'center';
  className?: string;
  positive?: (ModalFooterAction & SubButtonProps & { popoverMessage?: string }) | null;
  neutral?: (ModalFooterAction & SubButtonProps & { popoverMessage?: string }) | null;
  negative?: (ModalFooterAction & SubButtonProps) | null;
  padding?: number | string;
  buttonsShape?: ButtonShape;
  showTopBorder?: boolean;
}

export const ModalFooter = (props: ModalFooterProps) => {
  const {
    positive,
    negative,
    neutral,
    className,
    buttonsPosition,
    padding,
    buttonsShape = 'default',
    children,
    showTopBorder,
  } = props;

  /**
   * Buttons position
   */
  let position = '';
  switch (buttonsPosition) {
    case 'start':
      position = styles.alignStart;
      break;
    case 'end':
      position = styles.alignEnd;
      break;
    case 'between':
      position = styles.alignBetween;
      break;
    case 'center':
      position = styles.alignCenter;
      break;
    default:
      position = styles.alignEnd;
  }

  const positiveIconPlacement = positive?.iconPlacement ?? 'right';
  const negativeIconPlacement = negative?.iconPlacement ?? 'left';
  const tertiaryIconPlacement = neutral?.iconPlacement ?? 'left';
  const negativeType = negative?.type ?? ButtonTypes.default;
  const neutralType = neutral?.type ?? ButtonTypes.muted;
  /**
   * Return View
   */
  const hasPositive = !!positive;
  const hasNegative = !!negative && !negative?.hidden;
  const hasNeutral = !!neutral && !neutral?.hidden;
  const fallbackPadding = typeof padding === 'number'
    ? `${padding}px`
    : padding ?? 'var(--modal-footer-default-padding, 16px 32px 32px 32px)';
  const footerPadding = fallbackPadding.trim()
    ? `var(--modal-footer-fullscreen-padding, ${fallbackPadding})`
    : fallbackPadding;
  return (
    <ComponentContainer
      data-slot={'modal-footer'}
      style={{ padding: footerPadding }}
      className={classNames('modal-footer', showTopBorder ? 'modal-footer-border' : '', className)}
    >
      {children ? (
        children
      ) : (
        <div data-slot={'modal-footer-buttons'} data-position={buttonsPosition ?? 'end'} className={classNames('modal-footer-buttons', position)}>
          <AnimatedConditional animation={'none'} condition={hasNegative}>
            <Button
              {...getRowButtonTypeAndSize(negativeType)}
              testId={'modal-negative-cta'}
              iconLeft={negativeIconPlacement === 'left' ? negative?.icon : undefined}
              iconRight={negativeIconPlacement === 'right' ? negative?.icon : undefined}
              disabled={negative?.disabled}
              isLoading={negative?.isLoading}
              className={classNames('right-btn', negativeType === ButtonTypes.default ? 'modal-footer-default-secondary-action' : '')}
              onClick={() => {
                negative?.cta();
              }}
              shape={buttonsShape}
              replacements={negative?.replacements}
            >
              {negative?.text}
            </Button>
          </AnimatedConditional>
          <Render className={'modal-footer-group'} if={hasNeutral || hasPositive}>
            <Render if={hasNeutral}>
              <Popover position={'right'} message={neutral?.popoverMessage}>
                <Button
                  {...getRowButtonTypeAndSize(neutralType)}
                  testId={'modal-negative-cta'}
                  iconLeft={tertiaryIconPlacement === 'left' ? neutral?.icon : undefined}
                  iconRight={tertiaryIconPlacement === 'right' ? neutral?.icon : undefined}
                  disabled={neutral?.disabled}
                  isLoading={neutral?.isLoading}
                  className={classNames('center-btn', neutralType === ButtonTypes.default ? 'modal-footer-default-secondary-action' : '')}
                  onClick={() => {
                    neutral?.cta();
                  }}
                  shape={buttonsShape}
                  replacements={neutral?.replacements}
                >
                  {neutral?.text}
                </Button>
              </Popover>
            </Render>
            <AnimatedConditional animation={'none'} condition={hasPositive}>
              <Popover position={'right'} message={positive?.popoverMessage}>
                <Button
                  {...getRowButtonTypeAndSize(positive?.type ?? ButtonTypes.primary)}
                  testId={'modal-positive-cta'}
                  iconLeft={positiveIconPlacement === 'left' ? positive?.icon : undefined}
                  iconRight={positiveIconPlacement === 'right' ? positive?.icon : undefined}
                  disabled={positive?.disabled}
                  isLoading={positive?.isLoading}
                  onClick={() => {
                    positive?.cta();
                  }}
                  shape={buttonsShape}
                  replacements={positive?.replacements}
                >
                  {positive?.text}
                </Button>
              </Popover>
            </AnimatedConditional>
          </Render>
        </div>
      )}
    </ComponentContainer>
  );
};
