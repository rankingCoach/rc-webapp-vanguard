import styles from './CompetitorsMap.module.scss';
import { getOwnBusiness, mapCompetitors } from '@common/CompetitorsMap/CompetitorsMap.mapper';
import type { CompetitorMapItem } from '@common/CompetitorsMap/CompetitorsMap.slice';
import {
  type CompetitorsMapAction,
  CompetitorsMapReducer,
  CompetitorsMapSlice,
  CompetitorsMapType,
} from '@common/CompetitorsMap/CompetitorsMap.slice';
import type {
  CompetitorsMapCompetitor,
  CompetitorsMapImageReadiness,
  OwnLocationRankState,
} from '@common/CompetitorsMap/CompetitorsMap.types';
import { CompetitorsMapGoogleMap } from '@common/CompetitorsMap/CompetitorsMapGoogleMap/CompetitorsMapGoogleMap';
import { classNames } from '@helpers/classNames';
import { deviceService } from '@services/device.service';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { Render } from '@vanguard/Render/Render';
import { Skeleton, SkeletonTypes } from '@vanguard/Skeleton/Skeleton';
import React, { ReactNode, useEffect, useReducer, useState } from 'react';
import { CompetitorsMapSidebarContainer } from './CompetitorsMapSidebar/CompetitorsMapSidebar';
import { CompetitorsMapContext } from './use-competitors-map-state';

export * from './CompetitorsMap.types';

export interface CompetitorsMapProps {
  testId?: string;
  competitors: CompetitorsMapCompetitor[];
  /** The loaded set's own rank state; the own row shows no position when it is not ranked. */
  ownLocationRankState?: OwnLocationRankState | string | null;
  isCompetitorsLoading: boolean;
  rankedBy: string;
  className?: string;
  showTargetRegionOverlay?: boolean;
  hasSidebarPositionCircle?: boolean;
  ratingColor?: string;
  /**
   * Replaces the sidebar's "Local competitors ranked by …" headline — for a list that is NOT a ranking (the
   * competitor selection card lists the owner's rivals, nothing more). A translatable key; `rankedBy` is unused then.
   */
  sidebarHeadline?: string;
  /** Replaces the "#position" block at the left of a sidebar row (e.g. a checkbox); the own row gets it too. */
  renderRowLeft?: (item: CompetitorMapItem) => ReactNode;
  /** An extra line under a sidebar row's category/address line (e.g. the reason a rival is tracked). */
  renderRowExtra?: (item: CompetitorMapItem) => ReactNode;
  /**
   * `floating` (default): the list floats over the map's left part. `stacked`: the map on top, the list below it in
   * normal flow — for a narrow column (the chat), where a floating list would cover most of the pins.
   */
  sidebarPlacement?: 'floating' | 'stacked';
  /** Dashboard card: every list row on its own light grey card, darker on hover, blue when clicked. */
  cardRows?: boolean;
  /** Static email image render: no interaction, map fitted for capture (rc-webapp: ddd-agents `useIsEmailWidgetRender()`). */
  isEmailRender?: boolean;
  /** The ranked-location fallback in the sidebar headline (rc-webapp: `useLocationSettings().cityName`). */
  cityName?: string;
  /** Told when an email render cannot capture the map (rc-webapp: ddd-agents `WidgetImageReadinessContext`). */
  imageReadiness?: CompetitorsMapImageReadiness | null;
}

export const CompetitorsMap = (props: CompetitorsMapProps) => {
  const {
    testId = 'CompetitorsMap',
    className,
    isCompetitorsLoading,
    competitors,
    ownLocationRankState,
    sidebarPlacement,
    isEmailRender = false,
  } = props;
  const isStacked = sidebarPlacement === 'stacked';
  const [overlay, setOverlay] = useState<HTMLDivElement | null>(null);

  const [state, dispatch] = useReducer(
    (state: CompetitorsMapType, action: CompetitorsMapAction) => CompetitorsMapReducer(state, action),
    undefined,
    () => CompetitorsMapReducer(undefined, { type: '@@INIT' }),
  );
  const { setCompetitors, setOwnBusiness } = CompetitorsMapSlice;

  useEffect(() => {
    if (!isCompetitorsLoading) {
      const mappedCompetitors = mapCompetitors(competitors, ownLocationRankState);
      dispatch(setCompetitors(mappedCompetitors.length ? mappedCompetitors : []));
      dispatch(setOwnBusiness(mappedCompetitors.length ? getOwnBusiness(mappedCompetitors) : undefined));
      dispatch(CompetitorsMapSlice.setClickedCompetitor({ index: -1 }));
      dispatch(CompetitorsMapSlice.setHoveredCompetitor({ index: -1, hovered: false }));
    }
  }, [competitors, ownLocationRankState, isCompetitorsLoading, setCompetitors, setOwnBusiness]);

  /**
   * Loading State
   */
  if (isCompetitorsLoading) {
    return (
      <ComponentContainer testId={testId + '_Loading'} className={classNames(styles.componentContainer, className)}>
        <Skeleton type={SkeletonTypes.fill} />
      </ComponentContainer>
    );
  }

  /**
   * Return view
   * ---
   */
  return (
    <CompetitorsMapContext.Provider value={{ state, dispatch, overlay, isEmailRender }}>
      <ComponentContainer
        testId={testId}
        className={classNames(styles.componentContainer, isStacked && styles.stacked, className)}
      >
        <Render if={isEmailRender || deviceService.isDesktop()}>
          {isStacked ? (
            <div className={styles.mapSlot}>
              <CompetitorsMapGoogleMap {...props} />
            </div>
          ) : (
            <CompetitorsMapGoogleMap {...props} />
          )}
        </Render>

        <CompetitorsMapSidebarContainer {...props} />
        <div ref={setOverlay} className={styles.overlay} />
      </ComponentContainer>
    </CompetitorsMapContext.Provider>
  );
};
