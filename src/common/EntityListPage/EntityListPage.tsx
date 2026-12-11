import styles from './EntityListPage.module.scss';
import { FlatPage } from '@common/FlatPage/FlatPage';
import { PageSection } from '@common/PageSection/PageSection';
import { SurfaceCard } from '@common/SurfaceCard/SurfaceCard';
import { classNames } from '@helpers/classNames';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { Render } from '@vanguard/Render/Render';
import React, { useEffect } from 'react';
import { EntityListBody } from './EntityListBody/EntityListBody';
import { EntityListError } from './EntityListError/EntityListError';
import { EntityListToolbar } from './EntityListToolbar/EntityListToolbar';
import { Pager } from './Pager/Pager';
import type { EntityListPageProps, UseListQueryHook } from './types';
import { useEntityList } from './useEntityList';

const EntityListPageContent = <THook extends UseListQueryHook, TItem>(props: EntityListPageProps<THook, TItem>) => {
  const {
    config,
    title,
    belowHeader,
    aboveList,
    filters,
    searchPlaceholder,
    emptyState,
    stickyToolbar,
    wrapListBody,
    layout = 'panel',
  } = props;
  const list = useEntityList(config);
  const tableBreakpoint = config.tableLayout?.tableBreakpoint ?? 'md';
  // No global search box when the page wires up neither search fields nor a custom search builder.
  const showGlobalSearch = config.searchFields.length > 0 || !!config.buildSearchFilter;

  const { onItemsChange } = config;
  useEffect(() => {
    onItemsChange?.(list.items);
  }, [list.items, onItemsChange]);

  const listBody = (
    <>
      {list.isError ? (
        layout === 'cards' ? (
          <SurfaceCard padded>
            <EntityListError onRetry={list.refetch} />
          </SurfaceCard>
        ) : (
          <EntityListError onRetry={list.refetch} />
        )
      ) : (
        <EntityListBody
          list={list}
          config={config}
          emptyState={emptyState}
          tableBreakpoint={tableBreakpoint}
          layout={layout}
        />
      )}

      <Render if={list.paginationMode === 'prev-next' && !list.isError && (list.isLoading || !list.isEmpty)}>
        <Pager
          onPrev={list.prevPage}
          onNext={list.nextPage}
          hasPrev={list.hasPrevPage}
          hasNext={list.hasNextPage}
          pageSize={list.pageSize}
          pageSizeOptions={list.pageSizeOptions}
          onPageSizeChange={list.setPageSize}
          disabled={list.isRefetching}
          isLoading={list.isLoading}
        />
      </Render>
    </>
  );

  return (
    <>
      <Render if={!!belowHeader}>
        <div className={styles.belowHeader}>{belowHeader}</div>
      </Render>

      <EntityListToolbar
        globalSearch={list.globalSearch}
        onGlobalSearchChange={list.setGlobalSearch}
        sort={list.sort}
        onSortChange={list.setSort}
        sortOptions={config.sortOptions}
        displayMode={list.displayMode}
        onDisplayModeChange={list.setDisplayMode}
        showGridToggle={!!config.gridCard && !config.gridOnly}
        tableBreakpoint={tableBreakpoint}
        searchPlaceholder={searchPlaceholder}
        filters={filters}
        showGlobalSearch={showGlobalSearch}
        sticky={stickyToolbar}
        withoutDivider={layout === 'cards'}
      />

      <Render if={!!aboveList}>
        <div className={styles.aboveList}>{aboveList}</div>
      </Render>

      {wrapListBody ? wrapListBody(listBody) : listBody}
    </>
  );
};

export const EntityListPage = <THook extends UseListQueryHook, TItem>(props: EntityListPageProps<THook, TItem>) => {
  const { title, description, headerActions, className, disablePageSection, headerType, roundedEdges, layout } = props;

  // Cards layout inside a page that brings its own header (`disablePageSection`): no title of its own here either.
  if (layout === 'cards' && disablePageSection) {
    return (
      <div data-slot={'entity-list-page'} className={classNames(styles.pageContainer, className)}>
        <EntityListPageContent {...props} />
      </div>
    );
  }

  if (layout === 'cards') {
    return (
      // FlatPage's root carries its own slot; this one adds no box (display: contents)
      <div data-slot={'entity-list-page'} className={styles.slot}>
        <FlatPage
          title={title}
          description={description}
          headerActionArea={headerActions}
          className={classNames(styles.pageContainer, className)}
        >
          <EntityListPageContent {...props} />
        </FlatPage>
      </div>
    );
  }

  if (disablePageSection) {
    return (
      <div data-slot={'entity-list-page'} className={classNames(styles.pageContainer, className)}>
        <EntityListPageContent {...props} />
      </div>
    );
  }

  return (
    <ComponentContainer data-slot={'entity-list-page'} className={classNames(styles.pageContainer, className)}>
      <PageSection
        title={title}
        description={description}
        headerActionArea={headerActions}
        headerType={headerType}
        roundedEdges={roundedEdges}
      >
        <EntityListPageContent {...props} />
      </PageSection>
    </ComponentContainer>
  );
};
