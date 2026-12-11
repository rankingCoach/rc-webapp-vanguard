import { PageSectionRecommended } from '@common/PageSectionRecommended/PageSectionRecommended';
import { classNames } from '@helpers/classNames';
import React from 'react';

import styles from './ListingsUpsellPageSection.module.scss';

export interface ListingsUpsellPageSectionProps {
  totalDirectoriesCount: number;
  unlistedDirectoriesCount: number;
  subscriptionName?: string;
  cta?: () => void;
  className?: string;
}

/** The host decides visibility (feature, upgrades, listings loaded); the view always renders. */
export const ListingsUpsellPageSection = (props: ListingsUpsellPageSectionProps) => {
  const { totalDirectoriesCount, unlistedDirectoriesCount, subscriptionName, cta, className } = props;

  return (
    <PageSectionRecommended
      className={classNames(styles.noBorders, className)}
      imageUrl={''}
      hasBadge={true}
      buttonText={'Find out how you can get listed'}
      replacements={{
        total_directories_count: totalDirectoriesCount,
        unlisted_dir_count: unlistedDirectoriesCount,
        subscription_name: subscriptionName,
      }}
      title={[
        "You're not found in %unlisted_dir_count% directories.",
        'Publish your business now in all directories with one click.',
      ]}
      description={
        'Upgrade to %subscription_name%, and with just a few clicks, you can now automatically add your business to up to %total_directories_count% top directories or take over existing entries.'
      }
      onClick={cta}
    />
  );
};
