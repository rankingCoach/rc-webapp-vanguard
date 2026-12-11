import { GeneratedWithAIPill } from '@common/GeneratedWithAIPill/GeneratedWithAIPill';
import { InfoIcon, InfoIconProps } from '@common/InfoIcon/InfoIcon';
import { classNames } from '@helpers/classNames';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { IconSize } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Popover } from '@vanguard/Popover/Popover';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import React from 'react';

import styles from './EditableCard.module.scss';

export type EditableCardTitleAIType = {
  show: boolean;
  text: string;
  tooltipMessage?: string;
};

export interface EditableCardProps {
  title: string;
  className?: string;
  titleTextType?: TextTypes;
  titleWeight?: FontWeights;
  titleAiInfo?: EditableCardTitleAIType;
  /** Renders an info icon directly after the title — the place to park explanatory copy that would otherwise
   *  sit as a paragraph in the card body. Mirrors DashboardCard's `infoIconProps`. */
  titleInfoIconProps?: InfoIconProps;
  editCallback: () => void;
  hideEditButton?: boolean;
  editButtonIcon?: IconNames;
  editButtonText?: string;
  /** @deprecated The edit button always sits on the right. Kept so existing callers compile. */
  editButtonFloatRight?: boolean;
  popoverMessage?: string;
  children: React.ReactNode;
  testId?: string;
  translate?: boolean;
  actionBtns?: React.ReactNode;
  shouldHaveOnClickEventOnContainer?: boolean; // In some cases we do not want to have the onClick event on the whole container, for eg: on FineTuningServicesCard where there are several inner edit buttons inside card body
  border?: boolean;
  /** Forces the hover effect; a card with a container click already has it. */
  hoverable?: boolean;
  /** @deprecated The card always has its padding. Kept so existing callers compile. */
  padding?: boolean;
}

export const EditableCard = (props: EditableCardProps) => {
  const {
    title,
    className,
    titleTextType = TextTypes.textIntro,
    titleWeight = FontWeights.medium,
    titleAiInfo,
    titleInfoIconProps,
    editCallback,
    hideEditButton,
    editButtonIcon = IconNames.edit,
    editButtonText,
    popoverMessage,
    children,
    testId,
    translate = true,
    actionBtns,
    shouldHaveOnClickEventOnContainer = true,
    border,
    hoverable = false,
  } = props;

  /**
   *  the wrap button function has 2 main responsabilities
   *   - To wrap it in a popover if it has a message
   *   - to hide it if it should be hidden
   */
  function WrapButton(children: React.ReactElement, shouldHide = false) {
    if (shouldHide) {
      return null;
    }
    if (popoverMessage) {
      return <Popover message={popoverMessage}>{children}</Popover>;
    }
    return children;
  }

  return (
    <ComponentContainer
      data-slot={'editable-card'}
      testId={testId}
      className={classNames(
        styles.container,
        border ? styles.bordered : undefined,
        hoverable || (shouldHaveOnClickEventOnContainer && !hideEditButton) ? styles.hoverable : undefined,
        shouldHaveOnClickEventOnContainer && !!editCallback && !hideEditButton ? styles.editable : undefined,
        className,
      )}
      onClick={shouldHaveOnClickEventOnContainer && !!editCallback && !hideEditButton ? editCallback : undefined}
    >
      <div data-slot={'editable-card-header'} className={classNames(styles.header)}>
        <div>
          <Text testId={'title'} type={titleTextType} fontWeight={titleWeight} translate={translate}>
            {title}
          </Text>

          {titleInfoIconProps && <InfoIcon size={IconSize.small} {...titleInfoIconProps} />}

          {titleAiInfo?.show && (
            <>
              {titleAiInfo?.tooltipMessage && (
                <InfoIcon
                  message={titleAiInfo?.tooltipMessage}
                  theme={'dark'}
                  size={IconSize.small}
                  maxWidth={'fit-content'}
                />
              )}

              <GeneratedWithAIPill text={titleAiInfo.text} testId={'editable-card-generated-with-ai-pill'} />
            </>
          )}
        </div>

        <div data-slot={'editable-card-actions'} className={styles.actionBtns}>
          {actionBtns}
          {WrapButton(
            <Button
              testId={'cta'}
              size={ButtonSizes.medium}
              icon={editButtonIcon}
              onClick={shouldHaveOnClickEventOnContainer ? undefined : editCallback}
              type={ButtonTypes.muted}
              // a labelled edit button keeps its width; the icon-only pencil turns round and tinted
              className={editButtonText ? undefined : styles.editIconButton}
            >
              {editButtonText}
            </Button>,
            hideEditButton,
          )}
        </div>
      </div>

      <div data-slot={'editable-card-content'} className={styles.content}>
        {children}
      </div>
    </ComponentContainer>
  );
};
