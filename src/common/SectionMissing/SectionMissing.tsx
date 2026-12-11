import './SectionMissing.scss';

import { PermissionNotice } from '@common/PermissionNotice/PermissionNotice';
import { mb3, mt3 } from '@globalStyles';
import { classNames } from '@helpers/classNames';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { IconNames } from '@vanguard/Icon/IconNames';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import React from 'react';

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
  } = props;
  return (
    <ComponentContainer
      data-slot={'section-missing'}
      testId={testId}
      className={classNames('BusinessProfileSectionMissing-container', className)}
    >
      <Text type={TextTypes.textIntro} color={'--w900'} fontWeight={FontWeights.medium} className={mb3}>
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
