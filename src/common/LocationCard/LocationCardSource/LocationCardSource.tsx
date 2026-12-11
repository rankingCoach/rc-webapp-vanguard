import { classNames } from '@helpers/classNames';
import { Avatar } from '@vanguard/Avatar/Avatar';
import { AvatarIconMap } from '@vanguard/Avatar/Avatar.enum';
import { Text, TextTypes } from '@vanguard/Text/Text';
import React from 'react';
import styles from './LocationCardSource.module.scss';

/** Where a business match came from (rc-webapp: the swagger `BusinessLocationMatchSource`). */
export const LocationCardSourceType = {
  GOOGLE: 'GOOGLE',
  FACEBOOK: 'FACEBOOK',
};

export type LocationCardSourceProps = {
  source?: (typeof LocationCardSourceType)[keyof typeof LocationCardSourceType];
};

export const LocationCardSource = (props: LocationCardSourceProps) => {
  const { source } = props;

  return (
    <div className={classNames(styles.container)}>
      <Avatar
        size={'small'}
        icon={source === LocationCardSourceType.FACEBOOK ? AvatarIconMap.facebook : AvatarIconMap.gmb}
      />
      <Text type={TextTypes.textCaption} color={'--fn-fg-light'}>
        {source === LocationCardSourceType.FACEBOOK ? 'Facebook' : 'Google Business Profile'}
      </Text>
    </div>
  );
};
