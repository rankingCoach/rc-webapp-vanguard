import { SurfaceCard } from '@common/SurfaceCard/SurfaceCard';
import { Fragment, type ReactNode } from 'react';
import styles from './BusinessConnectAccountsBoard.module.scss';

const serviceOrder = ['facebook', 'google', 'x', 'linkedin'] as const;
export type ListingService = (typeof serviceOrder)[number];

export interface BusinessConnectAccountsBoardProps {
  services: Partial<Record<ListingService, ReactNode>>;
  layout?: 'panel' | 'cards';
  paddingTop?: number;
  isLoading?: boolean;
  loadingFallback?: ReactNode;
}

export const BusinessConnectAccountsBoard = ({
  services, layout = 'panel', paddingTop, isLoading, loadingFallback,
}: BusinessConnectAccountsBoardProps) => {
  if (isLoading) return <>{loadingFallback}</>;

  const cards = layout === 'cards';
  return (
    <div className={cards ? styles.cardsDirectories : styles.directories} style={{ paddingTop: paddingTop || 24 }}>
      {serviceOrder.map((id) => {
        const panel = services[id];
        if (panel == null || panel === false) return null;
        return cards ? (
          <SurfaceCard key={id} padded testId={`connections-card-${id}`}>{panel}</SurfaceCard>
        ) : <Fragment key={id}>{panel}</Fragment>;
      })}
    </div>
  );
};
