import styles from './CompetitorsMapSidebar.module.scss';
import { mapCompetitorsEntityAsListItems } from '@common/CompetitorsMap/_helpers/map-competitor-items';
import { CompetitorsMapProps } from '@common/CompetitorsMap/CompetitorsMap';
import { CompetitorsMapSlice } from '@common/CompetitorsMap/CompetitorsMap.slice';
import { useCompetitorsMapDispatch, useCompetitorsMapState } from '@common/CompetitorsMap/use-competitors-map-state';
import { InfoIcon } from '@common/InfoIcon/InfoIcon';
import { classNames } from '@helpers/classNames';
import { hostWritingStyle, translationService } from '@services/translation.service';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { IconSize } from '@vanguard/Icon/Icon';
import { ListItems } from '@vanguard/ListItems/ListItems';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import React, { useLayoutEffect, useMemo, useRef } from 'react';

export const CompetitorsMapSidebarContainer = (props: CompetitorsMapProps) => {
  const {
    rankedBy,
    hasSidebarPositionCircle = false,
    ratingColor = 'var(--n300)',
    sidebarHeadline,
    renderRowLeft,
    renderRowExtra,
    sidebarPlacement,
    cardRows = false,
    isEmailRender = false,
    cityName,
  } = props;
  const isStacked = sidebarPlacement === 'stacked';

  const dispatch = useCompetitorsMapDispatch();
  const { setClickedCompetitor, setHoveredCompetitor } = CompetitorsMapSlice;
  const { competitors, ownBusiness, clickedCompetitorIndex } = useCompetitorsMapState();

  const listItems = useMemo(
    () =>
      mapCompetitorsEntityAsListItems(competitors, {
        ratingColor,
        hasSidebarPositionCircle,
        renderRowLeft,
        renderRowExtra,
      }),
    [competitors, ratingColor, hasSidebarPositionCircle, renderRowLeft, renderRowExtra],
  );

  // Stacked only: Vanguard brings the active row into view with `scrollIntoView`, which also scrolls the chat around
  // the card and pushes the map off-screen. Each row's call is redirected to the list's own scroller; a layout effect
  // runs before Vanguard's row effects. Sticky rows ask for "nearest" and always stay in view, so they never scroll.
  const itemsListRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const scroller = itemsListRef.current?.querySelector('ul');
    if (!isStacked || !scroller) return;
    const rows = Array.from(scroller.querySelectorAll('li'));
    const ownDescriptors = rows.map((row) => Object.getOwnPropertyDescriptor(row, 'scrollIntoView'));
    rows.forEach((row) => {
      row.scrollIntoView = (options?: boolean | ScrollIntoViewOptions) => {
        if (typeof options === 'object' && options.block === 'nearest') return;
        const centredTop = row.offsetTop - (scroller.clientHeight - row.offsetHeight) / 2;
        scroller.scrollTo({ top: centredTop, behavior: 'smooth' });
      };
    });
    // Leaving stacked (or new rows) hands each row back its own method, or the inherited native one.
    return () =>
      rows.forEach((row, index) => {
        const ownDescriptor = ownDescriptors[index];
        if (ownDescriptor) Object.defineProperty(row, 'scrollIntoView', ownDescriptor);
        else Reflect.deleteProperty(row, 'scrollIntoView');
      });
  }, [isStacked, listItems]);

  /**
   * Return view
   * ---
   */
  return (
    <ComponentContainer className={classNames(styles.container, isStacked && styles.stacked)}>
      <div className={styles.sidebar} data-competitors-map-sidebar>
        <div className={styles.headline}>
          {sidebarHeadline ? (
            <Text
              testId={'competitors-map-sidebar-component-label-testid'}
              type={TextTypes.text}
              fontWeight={FontWeights.medium}
            >
              {sidebarHeadline}
            </Text>
          ) : (
            <Text
              testId={'competitors-map-sidebar-component-label-testid'}
              type={TextTypes.text}
              fontWeight={FontWeights.medium}
              replacements={{
                'ranked-by': translationService.get(rankedBy, undefined, undefined, hostWritingStyle()).value,
                'ranked-location':
                  ownBusiness?.cityName ??
                  cityName ??
                  translationService.get('your business', undefined, undefined, hostWritingStyle()).value,
                'ranked-by-style': 'color: var(--p500)',
              }}
            >
              {
                "Local competitors ranked by <span style='%ranked-by-style%'>%ranked-by%</span> in the area of %ranked-location%"
              }
            </Text>
          )}

          {/* The category under every row is the competitor's PRIMARY Google category
              (`LocationCompetitor::$categories` is a `GoogleCategories` set; the mapper takes
              `categories.elements[0].name` in CompetitorsMap.mapper.ts). Google returns those names in
              its own language, so they stay English inside a non-English interface — this tooltip says
              where they come from instead of leaving them looking untranslated. */}
          {!isEmailRender && (
            <InfoIcon
              testId={'competitors-map-sidebar-category-source-info-testid'}
              size={IconSize.small}
              title={'Business categories'}
              message={'Business categories come from Google and are shown in the language Google provides them in.'}
            />
          )}
        </div>

        <div ref={itemsListRef} className={classNames(styles.itemsList, isStacked && styles.stacked)}>
          <ListItems
            testId={'list-items-testid-competitors'}
            className={cardRows ? styles.cardRows : undefined}
            onHover={
              isEmailRender
                ? undefined
                : (marker, index, isHovered) => {
                    dispatch(setHoveredCompetitor({ index: index, hovered: isHovered }));
                  }
            }
            onClick={
              isEmailRender
                ? undefined
                : (marker, index) => {
                    dispatch(setClickedCompetitor({ index: index }));
                  }
            }
            activeIndex={clickedCompetitorIndex}
            stickyIndex={ownBusiness?.index}
            items={listItems}
            hasSidebarPositionCircle={hasSidebarPositionCircle}
            stickyItemStyles={{
              normal: styles.own,
              stuckBottom: styles.ownStuckBottom,
              stuckTop: styles.ownStuckTop,
            }}
          />
        </div>
      </div>
    </ComponentContainer>
  );
};
