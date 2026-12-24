import { InfoIcon } from '@common/InfoIcon/InfoIcon';
import { useIsDefaultVanguardLook } from '@helpers/is-design-language';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { IconNames, IconSize } from '@vanguard/Icon';
import { Text } from '@vanguard/Text/Text';
import type { ReactNode } from 'react';

import styles from './EngagementPostsList.module.scss';

interface EngagementPostsListSlots {
  filterSlot?: ReactNode;
  aboveListSection?: ReactNode;
  headerRefreshAction?: {
    label: string;
    onClick: () => void;
    disabled?: boolean;
    loading?: boolean;
    testId: string;
    translate: false;
  };
}

export interface EngagementPostsListProps {
  renderList: (slots: EngagementPostsListSlots) => ReactNode;
  filter?: { control: ReactNode; hint: ReactNode };
  refresh?: {
    /**
     * Already translated, trusted markup (as the 4.x view rendered its translated label): both refresh buttons render it
     * once and its tags; the header button's accessible name is its text content.
     */
    label: string;
    successMessage: ReactNode;
    onRefresh: () => void;
    loading?: boolean;
    succeeded?: boolean;
  };
}

export const EngagementPostsList = ({ renderList, filter, refresh }: EngagementPostsListProps) => {
  // Only the default look moves the refresh into the list's header; the other looks keep the link above the list.
  const isDefaultLook = useIsDefaultVanguardLook();
  const filterSlot = filter && (
    <div className={styles.filter}>
      {filter.control}
      <div className={styles.hint}>
        <InfoIcon size={IconSize.small} message={filter.hint} />
      </div>
    </div>
  );
  const aboveListSection = refresh && (refresh.succeeded || !isDefaultLook) ? (
    <div className={styles.refreshPostsButtonContainer}>
      {refresh.succeeded ? (
        <Text textAlign="center" color="var(--fn-fg-light, var(--vgk-role-fg-muted, GrayText))" translate={false}>
          {refresh.successMessage}
        </Text>
      ) : (
        <Button
          size={ButtonSizes.medium}
          type={ButtonTypes.default}
          iconLeft={IconNames.refresh}
          onClick={refresh.onRefresh}
          isLoading={refresh.loading}
          translate={false}
        >
          {refresh.label}
        </Button>
      )}
    </div>
  ) : undefined;
  const headerRefreshAction = refresh && isDefaultLook ? {
    label: refresh.label,
    onClick: refresh.onRefresh,
    loading: refresh.loading,
    disabled: refresh.succeeded,
    testId: 'engagement-posts-refresh-button',
    translate: false as const,
  } : undefined;

  return <>{renderList({ filterSlot, aboveListSection, headerRefreshAction })}</>;
};
