import { InfoBox } from '@vanguard/InfoBox/InfoBox';
import React from 'react';

import styles from './PermissionNotice.module.scss';

export type PermissionNoticeProps = {
  description?: string;
};

export const PermissionNotice = (props: PermissionNoticeProps) => {
  const {
    description = "You don't have permission to perform this action. Please ask your admin to grant access or handle it on your behalf.",
  } = props;

  return (
    <div data-slot={'permission-notice'} className={styles.permissionNoticeContainer}>
      <InfoBox type={'warn'} description={description} className={styles.infoBox} borderRadius={12} />
    </div>
  );
};
