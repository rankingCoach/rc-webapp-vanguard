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
  /** `classic` (default): a default button with a small pencil. `muted`: a muted icon button, round and tinted when
   *  it has no text. */
  editButtonVariant?: 'classic' | 'muted';
  /** Classic header: title and actions spread apart only below desktop. */
  editButtonFloatRight?: boolean;
  /** `classic` (default): see `editButtonFloatRight`. `spread`: title and actions always spread apart. */
  headerLayout?: 'classic' | 'spread';
  popoverMessage?: string;
  children: React.ReactNode;
  testId?: string;
  translate?: boolean;
  actionBtns?: React.ReactNode;
  shouldHaveOnClickEventOnContainer?: boolean; // In some cases we do not want to have the onClick event on the whole container, for eg: on FineTuningServicesCard where there are several inner edit buttons inside card body
  border?: boolean;
  /** Hover effect plus 24 px padding (8 px below tablet). */
  hoverable?: boolean;
  /** 24 px padding (8 px on mobile). */
  padding?: boolean;
  /** 24 px padding (8 px below tablet) and an 8 px radius on every card. */
  responsivePadding?: boolean;
  /** Hover effect whenever the card is editable (container click and a visible edit button). */
  hoverWhenEditable?: boolean;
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
    editButtonVariant = 'classic',
    editButtonFloatRight = false,
    headerLayout = 'classic',
    popoverMessage,
    children,
    testId,
    translate = true,
    actionBtns,
    shouldHaveOnClickEventOnContainer = true,
    border,
    hoverable = false,
    padding = false,
    responsivePadding = false,
    hoverWhenEditable = false,
  } = props;

  const isEditable = shouldHaveOnClickEventOnContainer && !!editCallback && !hideEditButton;
  const editButtonOnClick = shouldHaveOnClickEventOnContainer ? undefined : editCallback;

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
        responsivePadding ? styles.responsivePadding : undefined,
        hoverable ? styles.hoverable : undefined,
        hoverWhenEditable && shouldHaveOnClickEventOnContainer && !hideEditButton ? styles.hoverEffect : undefined,
        padding ? styles.padding : undefined,
        isEditable ? styles.editable : undefined,
        className,
      )}
      onClick={isEditable ? editCallback : undefined}
    >
      <div
        data-slot={'editable-card-header'}
        className={classNames(
          styles.header,
          editButtonFloatRight ? styles.editButtonFloatRight : undefined,
          headerLayout === 'spread' ? styles.headerSpread : undefined,
        )}
      >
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
            editButtonVariant === 'muted' ? (
              <Button
                testId={'cta'}
                size={ButtonSizes.medium}
                icon={editButtonIcon}
                onClick={editButtonOnClick}
                type={ButtonTypes.muted}
                // a labelled edit button keeps its width; the icon-only pencil turns round and tinted
                className={editButtonText ? undefined : styles.editIconButton}
              >
                {editButtonText}
              </Button>
            ) : (
              <Button
                testId={'cta'}
                size={ButtonSizes.medium}
                iconLeft={editButtonIcon}
                iconSize={IconSize.small}
                iconColor={'--n500'}
                onClick={editButtonOnClick}
                type={ButtonTypes.default}
              >
                {editButtonText}
              </Button>
            ),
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
