import { PageSectionBackground } from '@common/PageSection/PageSection';
import { PageSectionRecommended } from '@common/PageSectionRecommended/PageSectionRecommended';
import { SurfaceCard } from '@common/SurfaceCard/SurfaceCard';
import { useDynamicImport } from '@custom-hooks/use-dynamic-import/use-dynamic-import';
import React from 'react';

import styles from './AdsUpsell.module.scss';

export interface AdsUpsellProps {
  /** The main action: where the business starts its Google Ads campaign (a cross-sell link, not an upgrade). */
  onStart?: () => void;
}

/** Shown by the host while a paused, never-synced Google Ads account may launch a campaign; the view always renders. */
export const AdsUpsell = (props: AdsUpsellProps) => {
  const { onStart } = props;
  const { SvgIcon } = useDynamicImport(`UpsellTriggerGoogleAdsImage.svg`);

  // Its own card, as the Presence Insights reports around it.
  return (
    <SurfaceCard className={styles.card}>
      <PageSectionRecommended
        imageUrl={SvgIcon}
        hasBadge={true}
        title={'Promote your business in minutes'}
        description={[
          'Launch a professional Google Ads campaign in minutes. rankingCoach creates a selection of customized, targeted Google Ads that are live in a few clicks.',
        ]}
        buttonText={'Start promoting your business'}
        onClick={() => {
          onStart?.();
        }}
        background={PageSectionBackground.transparent}
        noDefaultPadding
        className={styles.recommendation}
      />
    </SurfaceCard>
  );
};
