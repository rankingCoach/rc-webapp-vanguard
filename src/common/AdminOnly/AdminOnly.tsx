import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { Icon, IconSize } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Popover } from '@vanguard/Popover/Popover';
import { Render } from '@vanguard/Render/Render';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import React, { ReactNode } from 'react';
import styles from './AdminOnly.module.scss';

export interface AdminOnlyProps {
  children: ReactNode;
  /**
   * Whether an RC admin operates this session: logged in as themselves (an admin with access to all resources) or
   * impersonating the customer. The host decides (rc-webapp: `useIsAdminOperatingSession()`); default false.
   */
  isAdminOperatingSession?: boolean;
  /**
   * Whether the "Admin only" notice frames the children (default true), so the admin knows the customer never sees
   * them. Pass false for a control that sits inline in a toolbar or a card header, where a framed block breaks the row.
   */
  showAdminOnlyNotice?: boolean;
  /**
   * One sentence beside the badge saying what exactly the customer does not get, for children the customer sees in
   * another form through `customerView`: "Only an admin can change the promotion code; the customer sees it read-only."
   */
  noticeText?: string;
  /** What a customer sees in place of the children (default: nothing). */
  customerView?: ReactNode;
  testId?: string;
}

/**
 * Renders its children only while an RC admin operates this session (`isAdminOperatingSession`); a customer gets `customerView`
 * (nothing by default). By default the children are framed by an "Admin only" notice (badge with a tooltip, plus the
 * optional `noticeText`), so the admin knows the customer never sees them; `showAdminOnlyNotice={false}` renders them
 * bare. Hides UI only: the endpoint behind every admin control enforces its own check. Not for data the backend sends
 * exclusively during impersonation (agent forensics, decision layer) — those surfaces gate on `useIsImpersonating()`
 * themselves.
 */
export const AdminOnly = (props: AdminOnlyProps) => {
  const {
    children,
    isAdminOperatingSession = false,
    showAdminOnlyNotice = true,
    noticeText,
    customerView = null,
    testId = 'admin-only',
  } = props;

  if (!isAdminOperatingSession) {
    return <>{customerView}</>;
  }
  if (!showAdminOnlyNotice) {
    return <>{children}</>;
  }

  return (
    <ComponentContainer testId={testId} className={styles.container}>
      <div className={styles.notice}>
        <Popover message={'Visible only to admins. Customers never see this.'} position={'top'}>
          <ComponentContainer testId={`${testId}-badge`} className={styles.badge}>
            <Icon type={IconSize.small} color={'var(--w900)'}>
              {IconNames.shield}
            </Icon>
            <Text type={TextTypes.textCaption} fontWeight={FontWeights.bold} color={'var(--w900)'}>
              Admin only
            </Text>
          </ComponentContainer>
        </Popover>
        <Render if={!!noticeText}>
          <Text type={TextTypes.textCaption} color={'var(--w900)'}>
            {noticeText ?? ''}
          </Text>
        </Render>
      </div>
      {children}
    </ComponentContainer>
  );
};
