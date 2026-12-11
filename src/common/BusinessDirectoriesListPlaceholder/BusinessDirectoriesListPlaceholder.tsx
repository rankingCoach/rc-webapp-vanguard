import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { Render } from '@vanguard/Render/Render';
import { Skeleton, SkeletonTypes } from '@vanguard/Skeleton/Skeleton';
import React from 'react';
import styles from './BusinessDirectoriesListPlaceHolder.module.scss';

import {
  dFlex,
  mr1,
  dFlexColumn,
  alignItemsCenter,
  gap3,
  justifyContentBetween,
  w100,
  dFlexTabletColumn,
  mt1,
  mb2,
  mb3,
} from '@globalStyles';
import { classNames } from '@helpers/classNames';
import { SurfaceCard } from '@common/SurfaceCard/SurfaceCard';

type BusinessDirectoriesListPlaceholderProps = {
  hideFilters?: boolean;
};

// Corners of the loaded card layout's pills: the filter chip ($x3) and the status a StatusBadge pill (32px). Skeleton
// sets its radius inline, so it goes in as a prop rather than through the classes.
const FILTER_CHIP_RADIUS = 24;
const STATUS_BADGE_RADIUS = 32;

/**
 * The card layout's loading state (listings page): filter chips, then directory groups of two cards each, shaped like
 * the loaded cards. Sizes come from classes; only the pill radii reach the skeletons as props.
 */
export const BusinessDirectoriesCardsPlaceholder = (props: BusinessDirectoriesListPlaceholderProps) => {
  const { hideFilters = false } = props;

  return (
    <ComponentContainer testId={'DirectoriesCardList_loading'} className={styles.cardsLayout}>
      <Render if={!hideFilters}>
        <div className={styles.chips}>
          <Skeleton
            type={SkeletonTypes.rectangle}
            className={styles.chip}
            borderRadius={FILTER_CHIP_RADIUS}
            color={'dark'}
          />
          <Skeleton
            type={SkeletonTypes.rectangle}
            className={styles.chip}
            borderRadius={FILTER_CHIP_RADIUS}
            color={'dark'}
          />
          <Skeleton
            type={SkeletonTypes.rectangle}
            className={styles.chip}
            borderRadius={FILTER_CHIP_RADIUS}
            color={'dark'}
          />
        </div>
      </Render>

      <DirectoryGroupPlaceholder />
      <DirectoryGroupPlaceholder />
    </ComponentContainer>
  );
};

const DirectoryGroupPlaceholder = () => {
  return (
    <div className={styles.group}>
      <Skeleton type={SkeletonTypes.rectangle} className={styles.groupLabel} color={'dark'} />
      <div className={styles.cardsGrid}>
        <DirectoryCardPlaceholder />
        <DirectoryCardPlaceholder />
      </div>
    </div>
  );
};

const DirectoryCardPlaceholder = () => {
  return (
    <SurfaceCard padded className={styles.surfaceCard}>
      <div className={styles.cardInCard}>
        <div className={styles.cardHeader}>
          <div className={styles.cardTitle}>
            <Skeleton type={SkeletonTypes.circle} className={styles.avatar} />
            <Skeleton type={SkeletonTypes.rectangle} className={styles.titleLine} />
          </div>
          <Skeleton type={SkeletonTypes.rectangle} className={styles.statusTag} borderRadius={STATUS_BADGE_RADIUS} />
        </div>
        <Skeleton type={SkeletonTypes.rectangle} className={styles.bodyLine} />
        <Skeleton type={SkeletonTypes.rectangle} className={styles.shortBodyLine} />
      </div>
    </SurfaceCard>
  );
};

export const BusinessDirectoriesListPlaceholder = (props: BusinessDirectoriesListPlaceholderProps) => {
  const { hideFilters = false } = props;

  return (
    <ComponentContainer testId={'DirectoriesCardList_loading'} className={styles.placeholderContainer}>
      <Render if={!hideFilters}>
        <BDFiltersPlaceholder />
      </Render>

      <div>
        <Skeleton
          type={SkeletonTypes.fill}
          style={{ height: 12, width: 101.1, borderRadius: 10 }}
          className={mb3}
          color={'dark'}
        />
        <div className={classNames(gap3, w100, dFlex, dFlexTabletColumn)}>
          <BDBigCardPlaceholder />
          <BDBigCardPlaceholder />
        </div>
      </div>

      <div>
        <Skeleton
          type={SkeletonTypes.fill}
          style={{ height: 12, width: 167.8, borderRadius: 10, marginTop: 29 }}
          className={mb3}
          color={'dark'}
        />
        <div className={classNames(gap3, w100, dFlex, dFlexTabletColumn)}>
          <BDSmallCardPlaceholder />
          <BDSmallCardPlaceholder />
        </div>
      </div>
    </ComponentContainer>
  );
};

const BDSmallCardPlaceholder = () => {
  return (
    <ComponentContainer className={classNames(styles.card)}>
      <div className={classNames(dFlex, alignItemsCenter)}>
        <Skeleton type={SkeletonTypes.circle} style={{ height: 56, width: 56, marginRight: 18 }} />
        <Skeleton type={SkeletonTypes.fill} style={{ height: 12, width: 125.6, borderRadius: 10 }} />
      </div>
      <div className={classNames(dFlex, alignItemsCenter, justifyContentBetween)}>
        <Skeleton type={SkeletonTypes.fill} style={{ height: 12, width: 99.1, borderRadius: 10, marginLeft: 8 }} />
        <Skeleton type={SkeletonTypes.fill} style={{ height: 24.3, width: 79.2, borderRadius: 12 }} />
      </div>
    </ComponentContainer>
  );
};

const BDBigCardPlaceholder = () => {
  return (
    <ComponentContainer className={classNames(styles.card, styles.bigCard)}>
      <div className={classNames(dFlex, alignItemsCenter)} style={{ marginBottom: 23 }}>
        <Skeleton type={SkeletonTypes.circle} style={{ height: 48, width: 48, marginRight: 18 }} />
        <Skeleton type={SkeletonTypes.fill} style={{ height: 12, width: 100.5, borderRadius: 10 }} />
      </div>
      <div className={classNames(dFlex, alignItemsCenter, justifyContentBetween)}>
        <Skeleton type={SkeletonTypes.fill} style={{ height: 12, width: 155.2, borderRadius: 10, marginLeft: 8 }} />
        <Skeleton type={SkeletonTypes.fill} style={{ height: 24.3, width: 79.2, borderRadius: 12 }} />
      </div>
      <Skeleton
        type={SkeletonTypes.fill}
        style={{ height: 12, width: 220.4, borderRadius: 10, marginTop: 24, marginLeft: 8 }}
      />
    </ComponentContainer>
  );
};

const BDFiltersPlaceholder = () => {
  return (
    <ComponentContainer className={dFlexColumn}>
      <Skeleton
        type={SkeletonTypes.fill}
        style={{ height: 12, width: 110, borderRadius: 10 }}
        className={classNames(mb2, mt1)}
        color={'dark'}
      />
      <div className={classNames(dFlex, alignItemsCenter)} style={{ marginBottom: 69 }}>
        <Skeleton type={SkeletonTypes.fill} style={{ height: 19.6, width: 19.3, borderRadius: 4 }} className={mr1} />
        <Skeleton type={SkeletonTypes.fill} style={{ height: 12, width: 84.3, borderRadius: 10, marginRight: 23.4 }} />
        <Skeleton type={SkeletonTypes.fill} style={{ height: 19.6, width: 19.3, borderRadius: 4 }} className={mr1} />
        <Skeleton type={SkeletonTypes.fill} style={{ height: 12, width: 65.5, borderRadius: 10, marginRight: 23.4 }} />
        <Skeleton type={SkeletonTypes.fill} style={{ height: 19.6, width: 19.3, borderRadius: 4 }} className={mr1} />
        <Skeleton type={SkeletonTypes.fill} style={{ height: 12, width: 93.4, borderRadius: 10 }} />
      </div>
    </ComponentContainer>
  );
};
