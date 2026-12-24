import styles from './PermissionNotice.module.scss';
import { TEXT_INK } from '@helpers/text-ink';
import { useAreRightsLoading } from '@custom-hooks/use-account-rights';
import { Text, TextTypes } from '@vanguard/Text/Text';
import { Lock } from 'lucide-react';
import React from 'react';

export type PermissionNoticeProps = {
  description?: string;
};

/**
 * One quiet notice with a lock (P37, SWP-36). It shows nothing while the host loads the rights
 * (`VanguardEnvironmentProvider` `rightsLoading`), so it never flashes for a user who may act. If the rights never
 * arrive it shows, so a page that hides its button always says why.
 */
export const PermissionNotice = (props: PermissionNoticeProps) => {
  const {
    description = "You don't have permission to perform this action. Please ask your admin to grant access or handle it on your behalf.",
  } = props;
  const areRightsLoading = useAreRightsLoading();

  if (areRightsLoading) {
    return null;
  }

  return (
    <div data-slot={'permission-notice'} data-testid={'permission-notice'} className={styles.notice}>
      <Lock className={styles.icon} size={18} strokeWidth={2} aria-hidden={true} />
      <Text type={TextTypes.textHelp} color={TEXT_INK} textAlign="left">
        {description}
      </Text>
    </div>
  );
};
