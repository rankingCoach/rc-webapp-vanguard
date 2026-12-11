import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { Skeleton, SkeletonTypes } from '@vanguard/Skeleton/Skeleton';
import { PageSection } from '@common/PageSection/PageSection';
import React from 'react';
import styles from './PublishingBoardPlaceholder.module.scss';
import { classNames } from '@helpers/classNames';
import { SurfaceCard } from '@common/SurfaceCard/SurfaceCard';

// Corners of the loaded card's controls: the CTA is Vanguard's rounded button (1.5rem), the status a StatusBadge pill
// (32px). Skeleton sets its radius inline, so it goes in as a prop rather than through the classes.
const ROUNDED_BUTTON_RADIUS = 24;
const STATUS_BADGE_RADIUS = 32;

export type PublishingBoardPlaceholderProps = { isInCard?: boolean };

export const PublishingBoardPlaceholder = ({ isInCard }: PublishingBoardPlaceholderProps) => {
  return (
    <PageSection testId={'PublishingBoard_Loading'} className={classNames(styles.placeholder)}>
      <div className={classNames(styles.directoryContainer)}>
        <PBDirectoryPlaceholder />
        <Skeleton type={SkeletonTypes.fill} style={{ width: 138, height: 47.7, borderRadius: 6 }} color={'dark'} />
      </div>
      <div className={classNames(styles.directoryContainer)}>
        <PBDirectoryPlaceholder />
        <Skeleton type={SkeletonTypes.fill} style={{ width: 138, height: 47.7, borderRadius: 6 }} />
      </div>
      <PBBusinessDirectoriesPlaceholder isInCard={isInCard} />
    </PageSection>
  );
};

const PBDirectoryPlaceholder = () => {
  return (
    <ComponentContainer className={classNames(styles.directory)}>
      <Skeleton type={SkeletonTypes.circle} style={{ width: 55, height: 55 }} />
      <div className={classNames(styles.text)}>
        <Skeleton type={SkeletonTypes.fill} style={{ width: 249.3, height: 18, borderRadius: 10 }} color={'dark'} />
        <Skeleton type={SkeletonTypes.fill} style={{ width: 192.9, height: 8, borderRadius: 10 }} />
      </div>
      <div className={classNames(styles.buttons)}>
        <Skeleton type={SkeletonTypes.fill} style={{ width: 88.2, height: 26, borderRadius: 20, marginBottom: 10 }} />
        <Skeleton type={SkeletonTypes.fill} style={{ width: 128.4, height: 12, borderRadius: 10 }} />
      </div>
    </ComponentContainer>
  );
};

export const PBBusinessDirectoriesPlaceholder = ({ isInCard }: PublishingBoardPlaceholderProps) => {
  return (
    <ComponentContainer className={classNames(styles.businessDirectory)}>
      <div className={classNames(styles.directory)}>
        <Skeleton type={SkeletonTypes.circle} style={{ width: 55, height: 55 }} />
        <div className={classNames(styles.title)}>
          <Skeleton type={SkeletonTypes.fill} style={{ width: 216.2, height: 18, borderRadius: 10 }} color={'dark'} />
          <Skeleton
            type={SkeletonTypes.fill}
            style={{ width: 169.9, height: 8, borderRadius: 10, marginBottom: 9, marginTop: 16 }}
          />
          <Skeleton type={SkeletonTypes.fill} style={{ width: 106.7, height: 8, borderRadius: 10 }} />
        </div>
        <PublishingBoardDonutPlaceholder isInCard={isInCard} />
      </div>
      <Skeleton type={SkeletonTypes.fill} style={{ width: 170, height: 47.7, borderRadius: 6 }} color={'dark'} />
    </ComponentContainer>
  );
};

export const PublishingBoardDonutPlaceholder = ({ isInCard }: PublishingBoardPlaceholderProps) => {
  if (isInCard) {
    return (
      <div className={styles.donutInCard}>
        <Skeleton type={SkeletonTypes.circle} className={styles.donutCircle} />
        <div className={styles.donutTags}>
          <Skeleton type={SkeletonTypes.rectangle} className={styles.statusTag} borderRadius={STATUS_BADGE_RADIUS} />
          <Skeleton type={SkeletonTypes.rectangle} className={styles.statusTag} borderRadius={STATUS_BADGE_RADIUS} />
          <Skeleton type={SkeletonTypes.rectangle} className={styles.statusTag} borderRadius={STATUS_BADGE_RADIUS} />
        </div>
      </div>
    );
  }

  return (
    <div className={classNames(styles.donut)} style={{ gap: 10 }}>
      <Skeleton type={SkeletonTypes.circle} style={{ width: 169.9, height: 169.9 }} />
      <div className={classNames(styles.donutBadge)}>
        <Skeleton
          type={SkeletonTypes.fill}
          style={{ width: 88.8, height: 26, borderRadius: 20 }}
          className={styles.badge}
        />
        <Skeleton
          type={SkeletonTypes.fill}
          style={{ width: 114.7, height: 26, borderRadius: 20 }}
          className={styles.badge}
        />
        <Skeleton type={SkeletonTypes.fill} style={{ width: 115.2, height: 26, borderRadius: 20 }} />
      </div>
    </div>
  );
};

/**
 * Dashboard card layout: one card per listing service, shaped like the loaded cards (title and status tag, body line,
 * CTA on the right; the directories card with its donut and tag legend). On desktop the body and status tag sit beside
 * the title, as in the loaded cards.
 */
export const PublishingBoardCardsPlaceholder = () => {
  return (
    <ComponentContainer testId={'PublishingBoard_Loading'} className={styles.cards}>
      <ServiceCardPlaceholder />
      <ServiceCardPlaceholder />
      <SurfaceCard padded className={styles.card}>
        <ServiceCardTitlePlaceholder />
        <div className={styles.cardBody}>
          <PublishingBoardDonutPlaceholder isInCard />
        </div>
        <div className={styles.cardActions}>
          <Skeleton
            type={SkeletonTypes.rectangle}
            className={styles.primaryButton}
            borderRadius={ROUNDED_BUTTON_RADIUS}
          />
        </div>
      </SurfaceCard>
    </ComponentContainer>
  );
};

const ServiceCardPlaceholder = () => {
  return (
    <SurfaceCard padded className={styles.card}>
      <ServiceCardTitlePlaceholder />
      <div className={styles.cardBody}>
        <Skeleton type={SkeletonTypes.rectangle} className={styles.bodyLine} />
        <Skeleton type={SkeletonTypes.rectangle} className={styles.statusTag} borderRadius={STATUS_BADGE_RADIUS} />
      </div>
      <div className={styles.cardActions}>
        <Skeleton
          type={SkeletonTypes.rectangle}
          className={styles.primaryButton}
          borderRadius={ROUNDED_BUTTON_RADIUS}
        />
      </div>
    </SurfaceCard>
  );
};

const ServiceCardTitlePlaceholder = () => {
  return (
    <div className={styles.cardTitle}>
      <Skeleton type={SkeletonTypes.circle} className={styles.avatar} />
      <div className={styles.cardTitleLines}>
        <Skeleton type={SkeletonTypes.rectangle} className={styles.titleLine} />
        <Skeleton type={SkeletonTypes.rectangle} className={styles.subtitleLine} />
      </div>
    </div>
  );
};
