import { classNames } from '@helpers/classNames';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { Skeleton, SkeletonTypes } from '@vanguard/Skeleton/Skeleton';
import { SurfaceCard } from '../SurfaceCard/SurfaceCard';
import styles from './LocationSummaryPageHeaderPlaceholder.module.scss';

const testId = 'LocationSummaryPageHeaderPlaceholder';

const HeaderPlaceholder = ({ size }: { size: 'tall' | 'short' }) => (
  <ComponentContainer className={classNames(styles.headerPlaceholder, styles[size])} testId={testId}>
    <Skeleton className={styles.cover} />
    <Skeleton className={styles.title} style={{ borderRadius: 4 }} />
    <Skeleton className={styles.subtitle} style={{ borderRadius: 2 }} />
  </ComponentContainer>
);

export const LocationSummaryPageHeaderPlaceholderTall = () => <HeaderPlaceholder size="tall" />;

export const LocationSummaryPageHeaderPlaceholderShort = () => <HeaderPlaceholder size="short" />;

export interface LocationSummaryPageHeaderPlaceholderInfoOnCoverProps {
  /** The cover height, in pixels, of the loaded header. */
  coverHeightPx: number;
}

export const LocationSummaryPageHeaderPlaceholderInfoOnCover = ({
  coverHeightPx,
}: LocationSummaryPageHeaderPlaceholderInfoOnCoverProps) => (
  <div className={styles.infoOnCoverRoot}>
    <SurfaceCard className={styles.infoOnCoverCard} clipContent={false} testId={testId}>
      <div className={styles.infoOnCoverCover} style={{ height: coverHeightPx }}>
        <Skeleton type={SkeletonTypes.fill} borderRadius={0} />
      </div>
      <div className={styles.infoOnCoverLogo}>
        <Skeleton type={SkeletonTypes.fill} borderRadius={0} />
      </div>
    </SurfaceCard>
  </div>
);
