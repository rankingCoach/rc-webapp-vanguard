import './ErrorImagesList.scss';

import styles from './ErrorImagesList.module.scss';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { Icon, IconSize } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { FontWeights, Text, TextReplacements, TextTypes } from '@vanguard/Text/Text';
import React from 'react';

export type MediaItemsErrorsDisplay = Record<
  string,
  {
    mediaItemsWithErrors: string[];
    replacements?: TextReplacements;
  }
>;
interface Props {
  mediaItemsErrors: MediaItemsErrorsDisplay;
  validMediaItemsCount: number;
  invalidMediaItemsCount?: number;
}

export const ErrorImagesList = (props: Props) => {
  const { mediaItemsErrors, validMediaItemsCount, invalidMediaItemsCount = 0 } = props;
  if (!Object.keys(mediaItemsErrors).length) {
    return null;
  }
  return (
    <ComponentContainer data-slot="error-images-list" className={'ErrorImagesList-container'}>
      <div data-slot="error-images-list-summary" className={styles.summary}>
        <Icon className={styles.summaryIcon} hasCircle={true} type={IconSize.small} color={'--e500'}>
          {IconNames.exclamation}
        </Icon>
        <Text replacements={{ no_of_issues: invalidMediaItemsCount }}>
          {"We have identified %no_of_issues% issue(s) with the media items you've uploaded."}
        </Text>
      </div>
      {Object.keys(mediaItemsErrors).map((errorText, idx) => {
        return (
          <div data-slot="error-images-list-error" key={idx} className={styles.error}>
            <Text type={TextTypes.textHelp} replacements={mediaItemsErrors[errorText].replacements}>
              {errorText}
            </Text>
            {mediaItemsErrors[errorText].mediaItemsWithErrors.map((error, index) => {
              return (
                <Text type={TextTypes.textHelp} key={index} fontWeight={FontWeights.bold}>
                  {error}
                </Text>
              );
            })}
          </div>
        );
      })}
    </ComponentContainer>
  );
};
