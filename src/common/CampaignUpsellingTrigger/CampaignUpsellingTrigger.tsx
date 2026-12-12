import styles from './CampaignUpsellingTrigger.module.scss';
import { PageSectionRecommended } from '@common/PageSectionRecommended/PageSectionRecommended';
import { classNames } from '@helpers/classNames';
import { FrostedGlass } from '@vanguard/FrostedGlass/FrostedGlass';
import React from 'react';
import Trigger from './images/trigger.svg';

/** The ad group budget's upgrade offer (rc-webapp: `state.AccountBudget.adGroupBudget.upgrade`). */
export type CampaignUpsellingTriggerUpgrade = {
  available?: boolean;
  productName?: string;
  upgradeLink?: string;
};

export type CampaignUpsellingTriggerProps = {
  upgrade?: CampaignUpsellingTriggerUpgrade | null;
  /** `cards`: rounded like the cards around it (the ribbon still reaches outside). */
  layout?: 'panel' | 'cards';
  /** "Learn more" hands the host the upgrade link (e.g. its router). Without it the trigger sets `location.href` (4.0). */
  onUpgradeNavigate?: (upgradeLink: string) => void;
};

export const CampaignUpsellingTrigger = (props: CampaignUpsellingTriggerProps) => {
  const { upgrade, layout = 'panel', onUpgradeNavigate } = props;

  if (!upgrade?.available) {
    return null;
  }

  return (
    <FrostedGlass
      testId={'CampaignUpsellingTrigger_TestId'}
      className={classNames(layout === 'cards' && styles.cardsLayout, styles.trigger)}
    >
      <PageSectionRecommended
        title={['Get more engagement and increase your budget']}
        description={
          'Increase your budget by upgrading to <b>%productName%</b>. With a higher budget, your ads will be displayed and clicked more often and you will get more visitors on your website.'
        }
        replacements={{ productName: upgrade.productName ?? '' }}
        imageUrl={Trigger}
        hasBadge={true}
        buttonText={'Learn more'}
        onClick={() => {
          const upgradeLink = upgrade.upgradeLink ?? '#';
          if (onUpgradeNavigate) {
            onUpgradeNavigate(upgradeLink);
            return;
          }
          location.href = upgradeLink;
        }}
      />
    </FrostedGlass>
  );
};
