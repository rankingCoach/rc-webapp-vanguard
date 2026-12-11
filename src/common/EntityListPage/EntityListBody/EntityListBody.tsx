import styles from './EntityListBody.module.scss';
import { SurfaceCard } from '@common/SurfaceCard/SurfaceCard';
import { ListLoader } from '@vanguard/ListLoader/ListLoader';
import { Render } from '@vanguard/Render/Render';
import { Skeleton } from '@vanguard/Skeleton/Skeleton';
import React from 'react';
import { EntityListEmpty } from '../EntityListEmpty/EntityListEmpty';
import { EntityListGrid } from '../EntityListGrid/EntityListGrid';
import { EntityListSkeleton } from '../EntityListSkeleton/EntityListSkeleton';
import { EntityListTable } from '../EntityListTable/EntityListTable';
import type { EmptyStateConfig, EntityListConfig, EntityListLayout, UseListQueryHook } from '../types';
import type { useEntityList } from '../useEntityList';

type EntityListBodyProps<THook extends UseListQueryHook, TItem> = {
  list: ReturnType<typeof useEntityList<THook, TItem>>;
  config: EntityListConfig<THook, TItem>;
  emptyState?: EmptyStateConfig;
  tableBreakpoint: 'md' | 'lg';
  layout?: EntityListLayout;
};

export const EntityListBody = <THook extends UseListQueryHook, TItem>(props: EntityListBodyProps<THook, TItem>) => {
  const { list, config, emptyState, tableBreakpoint, layout = 'panel' } = props;

  // Cards layout: the table and the empty state each sit in a card of their own; the grid cards bring theirs.
  const inCardsLayoutSurface = (content: React.ReactNode) =>
    layout === 'cards' ? <SurfaceCard padded>{content}</SurfaceCard> : content;
  // The table's card shows only where the table does (from its breakpoint on); below it the card fallback grid takes
  // over, on the page background.
  const inCardsLayoutTableSurface = (content: React.ReactNode) =>
    layout === 'cards' ? (
      <div className={tableBreakpoint === 'lg' ? styles.tableCardLg : styles.tableCardMd}>{content}</div>
    ) : (
      content
    );

  const isTableMode = list.displayMode !== 'grid' || !config.gridCard;
  const isDataLoading = list.isLoading || list.isRefetching;
  const cardFallbackClass = tableBreakpoint === 'lg' ? styles.cardFallbackLg : styles.cardFallbackMd;

  // `config.pendingItemCards` are cards for items the query result does not hold yet (e.g. an upload the
  // server took while the listing still answers without it). They must survive a refetch and an empty
  // list, so on those two paths they render in a grid of their own — same column tracks as the real grid,
  // so a pending card sits in the column a real card would. A list without `gridCard` has no card layout
  // to place them in, so they don't render there at all.
  const pendingItemCardsGrid =
    config.pendingItemCards && config.gridCard ? (
      <EntityListGrid
        items={[]}
        getItemKey={config.getItemKey}
        CardComponent={config.gridCard}
        columns={config.gridColumns}
        pendingItemCards={config.pendingItemCards}
      />
    ) : null;

  /** The same grid, spaced one row above whatever follows it — the loading paths put the skeleton there. */
  const pendingItemCardsAboveSkeleton = pendingItemCardsGrid ? (
    <div className={styles.pendingItemCardsAboveSkeleton}>{pendingItemCardsGrid}</div>
  ) : null;

  // The sentinel must render inside whichever element actually scrolls: the table's
  // internal scroll container in table mode, or the page flow in grid mode. Placing it
  // outside the scroll container makes it permanently visible and loops loadMore forever.
  const infiniteScrollFooter = (
    <>
      <Render if={list.hasMore && !list.isLoading && !list.isError}>
        <div ref={list.sentinelRef} className={styles.sentinel} aria-hidden="true" />
      </Render>
      <Render if={list.isFetchingMore}>
        {isTableMode ? (
          <div className={styles.loadingMoreRows}>
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className={styles.loadingMoreRow}>
                <Skeleton width="100%" height={16} borderRadius={4} />
              </div>
            ))}
          </div>
        ) : config.gridCard ? (
          // Continue the grid with one more row of card-shaped skeletons so "load more"
          // reads as the next page materializing in place rather than a detached spinner.
          <div className={styles.loadingMoreGrid}>
            <EntityListSkeleton
              displayMode="grid"
              columns={config.columns}
              hasGridCard
              gridCardSkeleton={config.gridCardSkeleton}
              gridColumns={config.gridColumns}
              gridCount={config.gridColumns ?? 3}
            />
          </div>
        ) : (
          <div className={styles.loadingMore}>
            <ListLoader loadersCount={1} />
          </div>
        )}
      </Render>
    </>
  );

  if (isTableMode) {
    return (
      <>
        {inCardsLayoutTableSurface(
          <EntityListTable
            items={list.items}
            columns={config.columns}
            sort={list.sort}
            onToggleSort={list.toggleSort}
            columnSearches={list.columnSearches}
            onColumnSearchChange={list.setColumnSearch}
            onClearAllSearches={list.clearAllSearches}
            isSearchActive={list.isSearchActive}
            getItemKey={config.getItemKey}
            onRowClick={config.onRowClick}
            loading={isDataLoading}
            showIndexColumn={config.tableLayout?.showIndexColumn}
            tableBreakpoint={tableBreakpoint}
            fullWidth={config.tableLayout?.fullWidth}
            noMaxHeight={config.tableLayout?.noMaxHeight}
            footer={infiniteScrollFooter}
          />,
        )}

        <Render if={!!config.gridCard}>
          <div className={cardFallbackClass}>
            {isDataLoading ? (
              <>
                {pendingItemCardsAboveSkeleton}
                <EntityListSkeleton
                  displayMode="grid"
                  columns={config.columns}
                  hasGridCard
                  gridCardSkeleton={config.gridCardSkeleton}
                  gridColumns={config.gridColumns}
                />
              </>
            ) : list.isEmpty ? (
              pendingItemCardsGrid
            ) : (
              <EntityListGrid
                items={list.items}
                getItemKey={config.getItemKey}
                CardComponent={config.gridCard!}
                columns={config.gridColumns}
                pendingItemCards={config.pendingItemCards}
              />
            )}
          </div>
        </Render>

        {/* Under the table breakpoint the card fallback above is the visible surface, and it shows the
            pending cards on an empty list — so the "nothing here yet" state stays away while an item is
            on its way in, same as the grid path below. */}
        <Render if={list.isEmpty && !isDataLoading && !pendingItemCardsGrid}>
          {inCardsLayoutSurface(
            <EntityListEmpty
              isSearchActive={list.isSearchActive}
              emptyState={emptyState}
              onClearSearch={list.clearAllSearches}
            />,
          )}
        </Render>
      </>
    );
  }

  if (isDataLoading) {
    return (
      <>
        {pendingItemCardsAboveSkeleton}
        <EntityListSkeleton
          displayMode="grid"
          columns={config.columns}
          hasGridCard
          gridCardSkeleton={config.gridCardSkeleton}
          gridColumns={config.gridColumns}
        />
      </>
    );
  }

  // A pending card is an item on its way in, so an otherwise empty list shows those cards rather than
  // the "nothing here yet" state — which would claim the opposite of what the user just did.
  if (list.isEmpty) {
    return (
      pendingItemCardsGrid ??
      inCardsLayoutSurface(
        <EntityListEmpty
          isSearchActive={list.isSearchActive}
          emptyState={emptyState}
          onClearSearch={list.clearAllSearches}
        />,
      )
    );
  }

  return (
    <>
      <EntityListGrid
        items={list.items}
        getItemKey={config.getItemKey}
        CardComponent={config.gridCard!}
        columns={config.gridColumns}
        pendingItemCards={config.pendingItemCards}
      />
      {infiniteScrollFooter}
    </>
  );
};
