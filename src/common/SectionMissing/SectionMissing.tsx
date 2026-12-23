import { EmptyStateBlock } from '@common/EmptyStateBlock/EmptyStateBlock';
import { PermissionNotice } from '@common/PermissionNotice/PermissionNotice';
import { classNames } from '@helpers/classNames';
import { TEXT_INK_LIGHT } from '@helpers/text-ink';
import { translationService } from '@services/translation.service';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Text, TextTypes } from '@vanguard/Text/Text';
import { type LucideIcon, Plus } from 'lucide-react';
import React from 'react';

export interface SectionMissingProps {
  title: string;
  /** @deprecated No effect: the button is always the muted 40 px pill. */
  buttonType?: ButtonTypes;
  /** @deprecated No effect: the button is always the muted 40 px pill. */
  buttonSize?: ButtonSizes;
  description?: string | string[];
  /** @deprecated No effect: the button is always the muted 40 px pill. */
  buttonRounded?: boolean;
  buttonText: string;
  buttonCallback: () => void;
  className?: string;
  testId?: string;
  readOnly?: boolean;
  /** The glyph in the round disc (lucide); default `Plus`. */
  icon?: LucideIcon;
}

/**
 * A missing part of a page (P34, SWP-32): the empty block with one action. The description is ONE paragraph: an array
 * is joined with a space, each string translated as its own key. Read-only shows the permission notice instead of the
 * button.
 */
export const SectionMissing = (props: SectionMissingProps) => {
  const { title, description, buttonText, buttonCallback, className, testId, readOnly, icon = Plus } = props;
  const descriptionText = Array.isArray(description)
    ? description.map((text) => translationService.get(text).value).join(' ')
    : undefined;

  return (
    <EmptyStateBlock
      data-slot={'section-missing'}
      testId={testId}
      className={classNames('BusinessProfileSectionMissing-container', className)}
      icon={icon}
      title={title}
      text={
        descriptionText ? (
          <Text type={TextTypes.textHelp} color={TEXT_INK_LIGHT} translate={false} textAlign="center">
            {descriptionText}
          </Text>
        ) : (
          description
        )
      }
      actions={
        readOnly ? (
          <PermissionNotice />
        ) : (
          <Button
            testId={testId ? `${testId}-button` : undefined}
            type={ButtonTypes.muted}
            size={ButtonSizes.large}
            rounded
            icon={IconNames.add}
            iconPosition="left"
            onClick={buttonCallback}
          >
            {buttonText}
          </Button>
        )
      }
    />
  );
};
