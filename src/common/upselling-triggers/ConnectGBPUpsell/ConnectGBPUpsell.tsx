import { PageSectionBackground } from '@common/PageSection/PageSection';
import { PageSectionRecommended } from '@common/PageSectionRecommended/PageSectionRecommended';
import { SurfaceCard } from '@common/SurfaceCard/SurfaceCard';
import { useDynamicImport } from '@custom-hooks/use-dynamic-import/use-dynamic-import';
import { Text, TextTypes } from '@vanguard/Text/Text';
import React from 'react';

import styles from './ConnectGBPUpsell.module.scss';

export interface ConnectGBPUpsellProps {
  /** The main action and the "create it" link: where the business connects (or creates) its Google Business Profile. */
  onConnect?: () => void;
}

/** Shown by the host while the location has no Google connection; the view itself always renders. */
export const ConnectGBPUpsell = (props: ConnectGBPUpsellProps) => {
  const { onConnect } = props;
  const { SvgIcon } = useDynamicImport(`presence/gbp_big_in_circle.svg`);

  // @todo use Yellow color for Recommendation Badge (after implementing it)
  // Its own card, as the Presence Insights reports around it.
  return (
    <SurfaceCard className={styles.card}>
      <PageSectionRecommended
        hasBadge={true}
        badgeText={'Needs your attention'}
        badgeTone={'attention'}
        imageUrl={SvgIcon}
        title={'Get more insights with your Google Business Profile!'}
        description={
          'You’re missing out on valuable insights that are only available through your Google Business Profile. A more complex view will help you better understand your business, show more recommended steps and improve your strategy.'
        }
        buttonText={'Connect Google Business Profile'}
        onClick={() => {
          onConnect?.();
        }}
        background={PageSectionBackground.transparent}
        noDefaultPadding
        className={styles.recommendation}
      >
        <Text
          type={TextTypes.textHelp}
          links={{
            createLink: {
              text: '',
              onClick: () => {
                onConnect?.();
              },
            },
          }}
        >
          {'Don’t have one? We’ll help you <createLink>create it</createLink>.'}
        </Text>
      </PageSectionRecommended>
    </SurfaceCard>
  );
};
