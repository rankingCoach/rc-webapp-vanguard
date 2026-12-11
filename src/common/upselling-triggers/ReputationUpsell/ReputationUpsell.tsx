import { PageSectionBackground } from '@common/PageSection/PageSection';
import { PageSectionRecommended } from '@common/PageSectionRecommended/PageSectionRecommended';
import { SurfaceCard } from '@common/SurfaceCard/SurfaceCard';
import { useDynamicImport } from '@custom-hooks/use-dynamic-import/use-dynamic-import';
import { FrostedGlass } from '@vanguard/FrostedGlass/FrostedGlass';
import React from 'react';

// The card shape of the sibling trigger: the ribbon's anchor padding.
import adsUpsellStyles from '../AdsUpsell/AdsUpsell.module.scss';

export interface ReputationUpsellProps {
  /** panel: today's frosted panel (default). cards: its own SurfaceCard. */
  layout?: 'panel' | 'cards';
  /** The main action: opens the upgrade (the host's upselling link). */
  onUpgrade?: () => void;
}

/** Shown by the host while the account can upgrade to the reputation distribution insights; the view always renders. */
export const ReputationUpsell = (props: ReputationUpsellProps) => {
  const { layout = 'panel', onUpgrade } = props;
  const { SvgIcon } = useDynamicImport(`UpsellTriggerGoogleAdsImage.svg`);

  const recommended = (
    <PageSectionRecommended
      imageUrl={SvgIcon}
      hasBadge={true}
      title={'Get even more insights into your reputation!'}
      description={[
        'Don’t miss any opportunity to become the Best in class. Discover more about your reputation status and see where you stand against your competition.',
      ]}
      buttonText={'See more insights'}
      onClick={() => {
        onUpgrade?.();
      }}
      {...(layout === 'cards' && {
        background: PageSectionBackground.transparent,
        noDefaultPadding: true,
        className: adsUpsellStyles.recommendation,
      })}
    />
  );

  if (layout === 'cards') {
    // The "Recommendation" ribbon wraps around the card's left edge, so the card must not clip it.
    return (
      <SurfaceCard clipContent={false} testId={'ReputationUpsell_Card'}>
        {recommended}
      </SurfaceCard>
    );
  }

  return <FrostedGlass>{recommended}</FrostedGlass>;
};
