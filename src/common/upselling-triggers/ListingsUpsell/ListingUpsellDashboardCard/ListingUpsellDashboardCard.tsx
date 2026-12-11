import { DashboardCard } from '@common/DashboardCard/DashboardCard';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import React from 'react';
import { ListingUpsellDashboardCardPlaceholder } from './ListingUpsellDashboardCardPlaceholder/ListingUpsellDashboardCardPlaceholder';

import styles from './ListingUpsellDashboardCard.module.scss';

export type ListingUpsellDashboardCardProps = {
  total: number;
  unlisted: number;
  subscriptionName: string;
  cta: () => void;
  /** The listings status donut (rc-webapp: presence `PublishingBoardStatusDonut`). */
  donut?: React.ReactNode;
  /** The donut's skeleton while loading (rc-webapp: presence `PublishingBoardDonutPlaceholder`). */
  donutPlaceholder?: React.ReactNode;
  classNames?: string;
  isLoading?: boolean;
};

export const ListingUpsellDashboardCard = (props: ListingUpsellDashboardCardProps) => {
  const { total, unlisted, subscriptionName, cta, donut, donutPlaceholder, classNames, isLoading } = props;

  if (isLoading) {
    return <ListingUpsellDashboardCardPlaceholder donutPlaceholder={donutPlaceholder} />;
  }

  return (
    <DashboardCard noPadding={true} className={classNames}>
      <div className={styles.container}>
        <div className={styles.row}>
          <div className={styles.left}>
            <Text
              type={TextTypes.textIntro}
              fontWeight={FontWeights.bold}
              replacements={{
                unlisted_dir_count: unlisted,
              }}
            >
              {"You're not found in %unlisted_dir_count% directories."}
            </Text>
            <Text
              replacements={{
                total_directories_count: total,
                subscription_name: subscriptionName,
              }}
              className={styles.text}
            >
              {
                'Upgrade to %subscription_name%, and with just a few clicks, you can now automatically add your business to up to %total_directories_count% top directories or take over existing entries.'
              }
            </Text>
            <Button size={ButtonSizes.extraLarge} type={ButtonTypes.primary} onClick={cta}>
              {'Find out how you can get listed'}
            </Button>
          </div>

          {donut && <div className={styles.right}>{donut}</div>}
        </div>
      </div>
    </DashboardCard>
  );
};
