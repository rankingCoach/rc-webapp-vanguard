import styles from './ListPage.module.scss';
import { useApplyListPageFilters } from '@common/ListPage/custom-hooks/use-apply-list-page-filters';
import { ListPageCardsLoader } from '@common/ListPage/ListPageCardsLoader/ListPageCardsLoader';
import { ListPageEmpty } from '@common/ListPage/ListPageEmpty/ListPageEmpty';
import { ListPageError } from '@common/ListPage/ListPageError/ListPageError';
import { ListPageFilters } from '@common/ListPage/ListPageFilters/ListPageFilters';
import { ListPageActions } from '@common/ListPage/ListPageHeaderWithActions/ListPageActions/ListPageActions';
import { ListPageHeader } from '@common/ListPage/ListPageHeaderWithActions/ListPageHeader/ListPageHeader';
import { ListPageNoMatch } from '@common/ListPage/ListPageNoMatch/ListPageNoMatch';
import type { ListPageRefreshAction } from '@common/ListPage/ListPageRefreshButton/ListPageRefreshButton';
import {
  buildListPageFiltersWithoutNarrowingFilters,
  hasActiveListPageFilters,
} from '@common/ListPage/list-page-active-filters';
import { PageSection, PageSectionRoundedEdges } from '@common/PageSection/PageSection';
import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
import { useScrollToTop } from '@helpers/scroll-to-top';
import { AssetPreloader } from '@vanguard/AssetPreloader/AssetPreloader';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { IconNames } from '@vanguard/Icon';
import { ListLoader } from '@vanguard/ListLoader/ListLoader';
import { Render } from '@vanguard/Render/Render';
import { FontWeights, Text, TextReplacements, TextTypes } from '@vanguard/Text/Text';
import React, { useEffect, useRef } from 'react';
import InfiniteScroll from 'react-infinite-scroll-component';

type InfiniteLoaderProps = {
  dataLength: number;
  hasMore: boolean;
  endMessage?: React.ReactNode;
  refreshFunction: () => void;
  nextFunction: () => void;
};

export type ListPageCheckbox = {
  name: string;
  queryParam?: string;
  labelText: string;
  /**
   * Count of filters this can be sent from BE
   * */
  value?: number;
  queryValue?: string | number;
  replacements?: TextReplacements;
};

export type ListPageCheckboxes = {
  title: string;
  items: ListPageCheckbox[];
  reducerKey: string;
  queryParam: string;
};

/** The list's state ListPage and its parts read (an rc-webapp container maps its slice to it). */
export type ListPageListState = {
  initialLoad?: boolean;
  itemsRequestLoading?: boolean;
  /** The last list request failed (P13: under the design language ListPage shows the list error with "Try again"). */
  itemsRequestError?: boolean;
  filters?: Record<string, any>;
  filtersModified?: boolean;
};

/** The writes ListPage and its parts make; `setFilter` takes the dotted path under `filters` (`status.published`). */
export type ListPageListActions = {
  setFilter: (path: string, value: unknown) => void;
  setFilters: (filters: Record<string, any>) => void;
  setFiltersModified: (filtersModified: boolean) => void;
};

/** The list's state and actions, as every ListPage part takes them. */
export type ListPageListBinding = {
  listState?: ListPageListState;
  listActions?: ListPageListActions;
};

/**
 * What ListPage hands the quick filter (P11): the list's state and actions, and `applyFilters`, which marks the filters
 * the quick filter just wrote as applied and refreshes the list with them (the panel's checkboxes wait for "Apply
 * filters"; a quick filter applies at once).
 */
export type ListPageQuickFilterProps = {
  listState: ListPageListState;
  listActions?: ListPageListActions;
  applyFilters: () => void;
};

/** The state of a list page with no list behind it (e.g. a static empty state). */
export const NO_LIST_PAGE_STATE: ListPageListState = {};

export type ListPageProps<ItemType> = {
  testId?: string;
  title: string;
  scrollToTopOnLoad?: boolean;
  replacements?: TextReplacements;
  subTitle: string;
  filters?: ListPageFilters;
  items?: ItemType[];
  listState?: ListPageListState;
  listActions?: ListPageListActions;
  emptyState?: boolean;
  emptyTitle?: React.ReactNode;
  emptySubtitle?: React.ReactNode;
  emptySvgIcon?: string;
  Card: React.ComponentType<{ item: ItemType }>; // Define the expected prop structure for Card
  headerAdditionalInformation?: React.ReactNode; // If no action is provided, show this additional information
  headerCustomSection?: React.ReactNode;
  headerActionsCustomSection?: React.ReactNode;
  headerBottomSection?: React.ReactNode;
  action?: {
    text: string;
    cta: () => void;
    iconLeft: IconNames;
    disabled?: boolean;
    loading?: boolean;
    /**
     * `primary` (default): the page's main action. `secondary`: a header action that is not the page's main task (the
     * mentions' search terms): a muted button, glass on the cloud under the design language.
     */
    type?: 'primary' | 'secondary';
    testId?: string;
  };
  /**
   * A refresh of the list (e.g. importing new posts) as a round icon button at the end of the filter row, next to the
   * filters (GST-56); glass on the cloud under the design language. Shown with the filter row, i.e. when the page has
   * filters. `label` is the translation key of its tooltip and accessible name.
   */
  headerRefreshAction?: ListPageRefreshAction;
  slots?: {
    filterSlot?: React.ReactNode;
    aboveListSection?: React.ReactNode;
    /**
     * A one-tap filter (a segment) above the filter row, only under the design language and below 768 px (P11, SWP-23).
     * A component, like `Card`: ListPage passes it the list's state and `applyFilters`.
     */
    quickFilter?: (props: ListPageQuickFilterProps) => React.ReactNode;
  };
  /**
   * Under the design language the filter button reads "Filter" at every width (GST-56, SWP-13). Without it the short
   * label is used only below 768 px (P11), wider screens keep "Open filters" / "Close filters".
   */
  compactFilterButton?: boolean;
  /** The filter panel's open state when the host owns it; read only together with `onShowFiltersChange`. */
  showFilters?: boolean;
  /**
   * The host owns the filter panel's open state (e.g. in its router) and ListPage leaves the URL alone. Without it
   * ListPage binds the state to the `showFilters` query param itself (history.replaceState), as in 4.0.
   */
  onShowFiltersChange?: (showFilters: boolean) => void;
  /**
   * A filter without a match (P12, design language only): when a narrowing filter is set and the list came back empty,
   * this title (a translation key, e.g. "No reviews match your filter") shows in the empty block with "Reset filters"
   * in place of the end message. Without it the end message stays.
   */
  noMatchTitle?: string;
  /** An optional sentence below `noMatchTitle` (a translation key). */
  noMatchText?: string;
  /** The reset button's label (a translation key); "Reset filters" by default. */
  noMatchActionLabel?: string;
  /**
   * Replaces the default reset of the no-match block. By default every narrowing filter is cleared (the sort order
   * stays) and the list loads again.
   */
  onResetFilters?: () => void;
  headerFiltersDisplayMode?: 'button' | 'checkbox';
  headerShowBottomLine?: boolean;
  /**
   * Skip the whole page header (title / subtitle / actions / rating). Used by the lightweight inline canvas preview
   * (ReviewsList / PostsList peek) where the {@link CanvasLauncherWidget} already carries the title — the heavy page header
   * would otherwise fill the clipped peek with chrome instead of actual list items.
   */
  hidePageHeader?: boolean;
  showEndMessage?: boolean;
  /**
   * Forwarded to `InfiniteScroll.scrollableTarget`. Set when this list is hosted
   * inside a scrolling parent that is not `window` (e.g. AI canvas drawer); pass
   * the id of that scroll container.
   */
  scrollableTargetId?: string;
  /**
   * Render the items as a plain list WITHOUT the infinite-scroll wrapper — just the first page, no scroll-driven
   * `next` fetches, no loader, no end message. Used for the lightweight inline preview of a canvas list widget in chat
   * (ReviewsList / PostsList), where the full paginated list lives in the canvas and the inline copy must stay cheap.
   */
  disableInfiniteScroll?: boolean;
  /**
   * `panel` (default): filters, the above-list section and the items together in one page card.
   * `cards`: filters, the above-list section and the end message on the page background; the empty state in its own
   * card. Each item's surface comes from the `Card` component (e.g. a SurfaceCard around it).
   */
  layout?: 'panel' | 'cards';
} & InfiniteLoaderProps;

/** Stable item key: item.id, then item.item.id (EngagementItem), fallback to index. */
const getItemKey = (item: unknown, index: number): string | number => {
  const candidate = item as { id?: string | number; item?: { id?: string | number } };
  return candidate?.id ?? candidate?.item?.id ?? `item-${index}`;
};

/**
 * Component
 */
export const ListPage = <T,>(props: ListPageProps<T>) => {
  const {
    headerBottomSection,
    Card,
    testId,
    items,
    emptyState = false,
    dataLength,
    hasMore,
    refreshFunction,
    nextFunction,
    showEndMessage = true,
    scrollToTopOnLoad,
    slots,
    listActions,
    scrollableTargetId,
    disableInfiniteScroll = false,
    hidePageHeader = false,
    layout = 'panel',
    // ListPageActions' own props: kept out of the host Card's props.
    showFilters: _showFilters,
    onShowFiltersChange: _onShowFiltersChange,
    ...rest
  } = props;
  const { filters, noMatchTitle, noMatchText, noMatchActionLabel, onResetFilters } = props;

  const scrollToTopFn = useScrollToTop();
  const ref = useRef(null);
  const applyFilters = useApplyListPageFilters(refreshFunction, listActions);
  const hasDesignLanguage = useHasDesignLanguageAttribute();
  const listState = props.listState ?? NO_LIST_PAGE_STATE;

  // biome-ignore lint/correctness/useExhaustiveDependencies: rc-webapp's deps, pinned by _ListPage.characterization.spec.tsx
  useEffect(() => {
    if (ref && scrollToTopOnLoad) {
      // @ts-ignore //TODOADI FIX ME
      scrollToTopFn(ref);
    }
  }, [ref, scrollToTopOnLoad]);

  // Clear filters when leaving the page
  useEffect(() => {
    return () => {
      if (listActions) {
        listActions.setFilters({});
        listActions.setFiltersModified(false);
      }
    };
  }, [listActions]);
  /**
   * No data
   */
  if (emptyState) {
    return <ListPageEmpty {...props} />;
  }

  const listItems = items?.map((item, index: number) => (
    <div key={getItemKey(item, index)} className={layout === 'cards' ? styles.cardsItem : styles.item}>
      <Card item={item} {...rest} />
    </div>
  ));

  // Design language (P13): a failed list request shows the list error with "Try again" in place of the loader, which
  // would turn forever (hasMore stays true after a failure).
  const showsRequestError = hasDesignLanguage && !!listState?.itemsRequestError && !listState?.itemsRequestLoading;

  // Design language (P12): an empty answer to a narrowing filter is "no match", not "the end of the list".
  const showsNoMatch =
    hasDesignLanguage &&
    !!noMatchTitle &&
    !showsRequestError &&
    !hasMore &&
    (items?.length ?? 0) === 0 &&
    !listState?.itemsRequestLoading &&
    hasActiveListPageFilters(filters, listState?.filters);

  const resetFilters = () => {
    if (onResetFilters) {
      onResetFilters();
      return;
    }
    if (!listActions) {
      return;
    }
    listActions.setFilters(buildListPageFiltersWithoutNarrowingFilters(filters, listState?.filters));
    applyFilters();
  };

  const endMessage = showsNoMatch ? (
    <ListPageNoMatch
      title={noMatchTitle}
      text={noMatchText}
      actionLabel={noMatchActionLabel}
      onResetFilters={resetFilters}
    />
  ) : showEndMessage ? (
    <EndMessage {...props} />
  ) : undefined;

  const list = disableInfiniteScroll ? (
    // Plain list: just the first page, no scroll-driven fetches, loader or end message.
    listItems
  ) : showsRequestError ? (
    <>
      {listItems}
      <ListPageError onRetry={refreshFunction} />
    </>
  ) : (
    <InfiniteScroll
      dataLength={dataLength} //This is important field to render the next data
      next={nextFunction}
      hasMore={hasMore}
      scrollThreshold={0.7}
      loader={layout === 'cards' ? <ListPageCardsLoader /> : <ListLoader />}
      initialScrollY={0}
      endMessage={endMessage}
      refreshFunction={refreshFunction}
      scrollableTarget={scrollableTargetId}
      style={{ overflow: 'visible' }} // Prevent scroll container issues
    >
      {listItems}
    </InfiniteScroll>
  );

  // Embedded (canvas peek): the host card carries the chrome, so no page title and no card around the list.
  if (hidePageHeader) {
    return (
      <ComponentContainer testId={testId ?? 'ListPage_Container'} innerRef={ref}>
        <AssetPreloader icons={[IconNames.filter, IconNames.close]} />
        <div data-testid={'ListPage_AboveListSection'}>{slots?.aboveListSection}</div>
        <div data-testid={'ListPage_InfiniteScroll'}>{list}</div>
      </ComponentContainer>
    );
  }

  // Cards layout: no page card around the list — controls on the page background, every item its own card.
  if (layout === 'cards') {
    return (
      <ComponentContainer testId={testId ?? 'ListPage_Container'} innerRef={ref}>
        <AssetPreloader icons={[IconNames.filter, IconNames.close]} />
        <ListPageHeader {...props}>
          <div data-testid={'ListPage_InfiniteScroll'} className={styles.cardsBody}>
            <ListPageActions {...props} applyFilters={applyFilters} />
            <Render if={slots?.aboveListSection !== undefined}>
              <div data-testid={'ListPage_AboveListSection'}>{slots?.aboveListSection}</div>
            </Render>
            {list}
          </div>
        </ListPageHeader>
      </ComponentContainer>
    );
  }

  /**
   * Return view
   * ---
   */
  return (
    <ComponentContainer testId={testId ?? 'ListPage_Container'} innerRef={ref}>
      <AssetPreloader icons={[IconNames.filter, IconNames.close]} />
      <ListPageHeader {...props}>
        <PageSection testId={'ListPage_InfiniteScroll'} roundedEdges={PageSectionRoundedEdges.both}>
          <ListPageActions {...props} applyFilters={applyFilters} />
          <Render if={slots?.aboveListSection !== undefined}>
            <div data-testid={'ListPage_AboveListSection'}>{slots?.aboveListSection}</div>
          </Render>
          {list}
        </PageSection>
      </ListPageHeader>
    </ComponentContainer>
  );
};

const EndMessage = <T,>(props: ListPageProps<T>) => {
  const { testId, endMessage } = props;
  return (
    <ComponentContainer testId={testId + '_EndMessage'} className={styles.endMessage}>
      <Text type={TextTypes.textHelp} fontWeight={FontWeights.bold}>
        You’ve reached the end of the list.
      </Text>
      <Text type={TextTypes.textHelp} fontWeight={FontWeights.bold}>
        {endMessage}
      </Text>
    </ComponentContainer>
  );
};
