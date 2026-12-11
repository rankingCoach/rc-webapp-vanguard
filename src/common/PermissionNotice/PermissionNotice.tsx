import { useAreRightsKnown } from '@custom-hooks/use-account-rights';
import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
import { InfoBox } from '@vanguard/InfoBox/InfoBox';
import { Text } from '@vanguard/Text/Text';
import { Lock } from 'lucide-react';
import React from 'react';

import styles from './PermissionNotice.module.scss';

export type PermissionNoticeProps = {
  description?: string;
};

export const PermissionNotice = (props: PermissionNoticeProps) => {
  const {
    description = "You don't have permission to perform this action. Please ask your admin to grant access or handle it on your behalf.",
  } = props;
  const isDesignLanguage = useHasDesignLanguageAttribute();
  const areRightsKnown = useAreRightsKnown();

  // Design language (P37, SWP-36): one quiet notice of the ground (a lock, the sentence), no yellow wash and no second
  // box; nothing until the rights are known, so a sub-user never sees it flash on a page they may use
  if (isDesignLanguage) {
    if (!areRightsKnown) {
      return null;
    }

    return (
      <div data-slot={'permission-notice'} data-testid={'permission-notice'} className={styles.notice}>
        <Lock className={styles.icon} size={18} strokeWidth={2} aria-hidden={true} />
        <Text className={styles.text}>{description}</Text>
      </div>
    );
  }

  return (
    <div data-slot={'permission-notice'} className={styles.permissionNoticeContainer}>
      <InfoBox type={'warn'} description={description} className={styles.infoBox} borderRadius={12} />
    </div>
  );
};
