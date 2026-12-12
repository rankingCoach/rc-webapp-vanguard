import './SectionMissing.scss';

import { EmptyStateBlock } from '@common/EmptyStateBlock/EmptyStateBlock';
import { PermissionNotice } from '@common/PermissionNotice/PermissionNotice';
import { mb3, mt3 } from '@globalStyles';
import { classNames } from '@helpers/classNames';
import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
import { translationService } from '@services/translation.service';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { IconNames } from '@vanguard/Icon/IconNames';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import { type LucideIcon, Plus } from 'lucide-react';
import React from 'react';

import styles from './SectionMissing.module.scss';

export interface SectionMissingProps {
  title: string;
  buttonType?: ButtonTypes;
  buttonSize?: ButtonSizes;
  description?: string | string[];
  buttonRounded?: boolean;
  buttonText: string;
  buttonCallback: () => void;
  className?: string;
  testId?: string;
  readOnly?: boolean;
  /** The glyph of the empty block under the design language (lucide); default `Plus`. */
  icon?: LucideIcon;
}

export const SectionMissing = (props: SectionMissingProps) => {
  const {
    title,
    description,
    buttonType = ButtonTypes.muted,
    buttonSize = ButtonSizes.medium,
    buttonRounded,
    buttonText,
    buttonCallback,
    className,
    testId,
    readOnly,
    icon = Plus,
  } = props;
  const isDesignLanguage = useHasDesignLanguageAttribute();

  // Design language (P34, SWP-32): the empty block of the design language instead of the yellow box. The description
  // is ONE paragraph: an array is joined with a space, each string translated as its own key. The button is the muted
  // 40 px pill whatever the caller's type, size and shape; read-only shows the permission notice in its place.
  if (isDesignLanguage) {
    const descriptionText = Array.isArray(description)
      ? description.map((text) => translationService.get(text).value).join(' ')
      : undefined;

    return (
      <EmptyStateBlock
        testId={testId}
        className={className}
        icon={icon}
        title={title}
        text={
          descriptionText ? (
            <Text translate={false} textAlign="center" className={styles.text}>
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
  }

  return (
    <ComponentContainer
      data-slot={'section-missing'}
      testId={testId}
      className={classNames('BusinessProfileSectionMissing-container', className)}
    >
      <Text
        type={TextTypes.textIntro}
        color="var(--w900, var(--section-missing-heading-ink, inherit))"
        fontWeight={FontWeights.medium}
        className={mb3}
      >
        {title}
      </Text>

      {description &&
        (Array.isArray(description) ? (
          description.map((text, index) => {
            return (
              <Text type={TextTypes.text} key={index}>
                {text}
              </Text>
            );
          })
        ) : (
          <Text type={TextTypes.text}>{description}</Text>
        ))}

      {readOnly ? (
        <PermissionNotice />
      ) : (
        <Button
          testId={testId ? `${testId}-button` : undefined}
          className={classNames(mt3)}
          type={buttonType}
          size={buttonSize}
          rounded={buttonRounded}
          icon={IconNames.add}
          iconPosition="left"
          onClick={buttonCallback}
        >
          {buttonText}
        </Button>
      )}
    </ComponentContainer>
  );
};
