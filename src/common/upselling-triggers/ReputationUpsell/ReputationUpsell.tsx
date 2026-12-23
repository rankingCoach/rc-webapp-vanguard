import { PageSectionBackground } from '@common/PageSection/PageSection';
import { PageSectionRecommended } from '@common/PageSectionRecommended/PageSectionRecommended';
import { SurfaceCard } from '@common/SurfaceCard/SurfaceCard';
import { useDynamicImport } from '@custom-hooks/use-dynamic-import/use-dynamic-import';
import React from 'react';

export interface ReputationUpsellProps {
  /** panel: the white recommendation card (default). cards: the same offer in a SurfaceCard. */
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
      background={layout === 'cards' ? PageSectionBackground.transparent : undefined}
    />
  );

  if (layout === 'cards') {
    return <SurfaceCard testId={'ReputationUpsell_Card'}>{recommended}</SurfaceCard>;
  }

  return recommended;
};
