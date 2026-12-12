import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { IconSize } from '@vanguard/Icon/Icon';
import { Collapse } from '@vanguard/Collapse';
import { IconNames } from '@vanguard/Icon/IconNames';
import { StatusBadge } from '@vanguard/StatusBadge/StatusBadge';
import { useState } from 'react';
import type { DirectoriesListCardProps } from './types';
import styles from './BusinessDirectoriesCard.module.scss';
import { classNames } from '@helpers/classNames';
import { DirectoriesExtendedNetwork } from './DirectoriesExtendedNetwork';
import { DirectoriesCardStatus } from './DirectoriesCardStatus';
import { DirectoriesCardCollapsible } from './DirectoriesCardCollapsible';
import { BusinessDirectoriesCardTitle } from './DirectoriesCardTitle';
import { DirectoriesCardDivergences } from './DirectoriesCardDivergences';
import { DirectoriesCardStatusText } from './DirectoriesCardStatusText';
import { SurfaceCard } from '@common/SurfaceCard/SurfaceCard';
import { translationService } from '@services/translation.service';

export type BusinessDirectoriesCardProps = DirectoriesListCardProps & {
  /**
   * `cards`: the listings page's card, matching the publishing board cards above it — status tag and caret in the
   * header, "View listing" at the top left below it, the key fields as a Field | Status table.
   */
  layout?: 'panel' | 'cards';
  showDetailsLabel?: string;
  hideDetailsLabel?: string;
};

export const BusinessDirectoriesCard = (props: BusinessDirectoriesCardProps) => {
  const {
    layout = 'panel',
    showDetailsLabel = translationService.get('Show directory details').value,
    hideDetailsLabel = translationService.get('Hide directory details').value,
    ...directory
  } = props;
  const { partners, status, divergences, statusDetails } = directory;
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const isCardsLayout = layout === 'cards';

  const isNotFound = status === 'notListed';
  const showKeyInfo = status === 'listed' || status === 'incomplete';
  // "Not found" has nothing to collapse: its status text and details are always shown.
  const showDetails = isNotFound || isOpen;

  // Cards layout: a muted button like "View listing", in the muted button's own colors.
  const toggleButton = !isNotFound && (
    <Button
      shape={'round'}
      testId={'business-directory-card-toggle'}
      ariaLabel={isOpen ? hideDetailsLabel : showDetailsLabel}
      type={isCardsLayout ? ButtonTypes.muted : ButtonTypes.default}
      size={isCardsLayout ? ButtonSizes.small : ButtonSizes.medium}
      iconLeft={isOpen ? IconNames.caretUp : IconNames.caretDown}
      iconSize={IconSize.small}
      iconColor={isCardsLayout ? undefined : '--fn-fg-light'}
      iconHoverColor={isCardsLayout ? undefined : '--fn-fg'}
      onClick={() => {
        setIsOpen((prev) => {
          return !prev;
        });
      }}
    />
  );

  if (isCardsLayout) {
    return (
      <SurfaceCard padded className={styles.surfaceCard} testId={'BusinessDirectoriesCard'}>
        <div className={styles.cardContent}>
          <div className={styles.cardHeader}>
            <BusinessDirectoriesCardTitle {...directory} />
            <div className={styles.cardHeaderEnd}>
              <StatusBadge
                status={statusDetails.statusBadgeStatus}
                hideIcon={true}
                text={statusDetails.readableStatus}
              />
              {toggleButton}
            </div>
          </div>

          <DirectoriesCardStatus {...directory} layout={'cards'} onOpenDetails={() => setIsOpen(true)} />

          {/* Open: the panel layout's divider between the status row and the details. */}
          {isOpen && <div className={styles.detailsDivider} />}

          {/* Collapsed: the key fields only. Open: the status text above every checked field, the details below. Shown
              or hidden outright rather than through Collapse: a closed Collapse still takes a gap in the card. */}
          {showDetails && <DirectoriesCardStatusText statusDetails={statusDetails} />}

          {showKeyInfo && divergences && (
            <DirectoriesCardDivergences divergences={divergences} showOnlyKeyFields={!isOpen} variant={'compact'} />
          )}

          {showDetails && <DirectoriesCardCollapsible hideBorder={true} layout={'cards'} {...directory} />}

          {partners && <DirectoriesExtendedNetwork partners={partners} onOpen={directory.onShowPartners} />}
        </div>
      </SurfaceCard>
    );
  }

  return (
    <ComponentContainer className={classNames(styles.container)}>
      {toggleButton && <div className={styles.toggle}>{toggleButton}</div>}

      <BusinessDirectoriesCardTitle {...directory} />

      <DirectoriesCardStatus {...directory} onOpenDetails={() => setIsOpen(true)} />

      {showKeyInfo && divergences && !isOpen && (
        <DirectoriesCardDivergences divergences={divergences} showOnlyKeyFields={true} />
      )}

      {isNotFound ? (
        <DirectoriesCardCollapsible hideBorder={true} {...directory} />
      ) : (
        <Collapse open={isOpen}>
          <DirectoriesCardCollapsible {...directory} />
        </Collapse>
      )}

      {partners && <DirectoriesExtendedNetwork partners={partners} onOpen={directory.onShowPartners} />}
    </ComponentContainer>
  );
};
