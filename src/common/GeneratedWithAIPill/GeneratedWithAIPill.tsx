import { classNames } from '@helpers/classNames';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { Icon } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Text, TextTypes } from '@vanguard/Text/Text';
import React from 'react';

import styles from './GeneratedWithAIPill.module.scss';

export type GeneratedWithAIPillProps = {
  text?: string;
  contain?: boolean;
  /** rc-webapp's base pill: drops the 4.0 `height: fit-content`, so the pill stretches with its parent. Default false. */
  fillHeight?: boolean;
  testId?: string;
};

export const GeneratedWithAIPill = (props: GeneratedWithAIPillProps) => {
  const { text, testId, contain, fillHeight } = props;

  return (
    <ComponentContainer
      data-slot={'generated-with-ai-pill'}
      testId={testId}
      className={classNames(
        styles.aiPill,
        fillHeight ? styles.aiPillFillHeight : undefined,
        contain ? styles.aiPillContain : undefined,
      )}
    >
      <Icon color="var(--a1-500, var(--generated-ai-pill-ink))">{IconNames.ai}</Icon>
      <Text type={TextTypes.textHelp} color="var(--a1-500, var(--generated-ai-pill-ink))">
        {text ?? 'Found by us'}
      </Text>
    </ComponentContainer>
  );
};
