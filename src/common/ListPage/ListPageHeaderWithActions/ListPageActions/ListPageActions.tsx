import styles from '../ListPageHeaderWithActions.module.scss';
import { ListPageProps, type ListPageQuickFilterProps, NO_LIST_PAGE_STATE } from '@common/ListPage/ListPage';
import { ListPageCheckboxGroup } from '@common/ListPage/ListPageCheckboxGroup/ListPageCheckboxGroup';
import { ListPageDateRangePicker } from '@common/ListPage/ListPageDateRangePicker/ListPageDateRangePicker';
import { ListPageCheckboxFilter } from '@common/ListPage/ListPageFilters/ListPageCheckboxFilter';
import { ListPageDateRangeFilter } from '@common/ListPage/ListPageFilters/ListPageDateRangeFilter';
import { ListPageFilterType } from '@common/ListPage/ListPageFilters/ListPageFilter';
import { ListPageRadioFilter } from '@common/ListPage/ListPageFilters/ListPageRadioFilter';
import { ListPageSelectorFilter } from '@common/ListPage/ListPageFilters/ListPageSelectorFilter';
import { ListPageSwitchFilter } from '@common/ListPage/ListPageFilters/ListPageSwitchFilter';
import { useHandleAutomaticFilterRequests } from '@common/ListPage/ListPageHeaderWithActions/ListPageActions/custom-hooks/use-handle-automatic-filter-requests';
import { ListPageRadioGroup } from '@common/ListPage/ListPageRadioGroup/ListPageRadioGroup';
import { ListPageRefreshButton } from '@common/ListPage/ListPageRefreshButton/ListPageRefreshButton';
import { ListPageSelector } from '@common/ListPage/ListPageSelector/ListPageSelector';
import { ListPageSwitchGroup } from '@common/ListPage/ListPageSwitchGroup/ListPageSwitchGroup';
import { convertStateFiltersToQueryParams } from '@common/ListPage/list-page-filters-query';
import { PageSection, PageSectionBackground } from '@common/PageSection/PageSection';
import { breakpoints } from '@config/breakpoints';
import { useBindQueryParamToState } from '@custom-hooks/use-bind-query-param-to-state';
import { useMediaQuery } from '@custom-hooks/use-media-query/use-media-query';
import { useDelayedLoading } from '@custom-hooks/useDelayedLoading';
import { classNames } from '@helpers/classNames';
import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { Collapse } from '@vanguard/Collapse';
import { IconNames } from '@vanguard/Icon';
import { Render } from '@vanguard/Render/Render';
import React, { useEffect, useState } from 'react';

export type ListPageActionsProps<T> = ListPageProps<T> & {
  testId?: string;
  skipSetFiltersModified?: boolean;
  /** From ListPage: applies the filters the quick filter wrote (see `useApplyListPageFilters`). */
  applyFilters?: () => void;
};

/** Below 768 px (`<=mobile`): the quick filter shows and the filter row stays one line under the design language (P11). */
const LIST_PAGE_PHONE_MEDIA_QUERY = `(max-width:${breakpoints.mobile}px)`;

type QuickFilterSlotProps = ListPageQuickFilterProps & {
  renderQuickFilter: (props: ListPageQuickFilterProps) => React.ReactNode;
};

/** The quick filter in a component of its own: its hooks come and go with it, not with ListPageActions' (R1-12 F2). */
const QuickFilterSlot = (props: QuickFilterSlotProps) => {
  const { renderQuickFilter, ...quickFilterProps } = props;
  return renderQuickFilter(quickFilterProps);
};

export const ListPageActions = <T,>(props: ListPageActionsProps<T>) => {
  const {
    testId,
    filters = { elements: [], automaticRequest: false },
    refreshFunction,
    listState,
    listActions,
    headerFiltersDisplayMode = 'button',
    headerActionsCustomSection,
    headerBottomSection,
    headerShowBottomLine = false,
    skipSetFiltersModified = false,
    headerRefreshAction,
    compactFilterButton = false,
    applyFilters,
    showFilters: showFiltersProp,
    onShowFiltersChange,
  } = props;
  const renderQuickFilter = props.slots?.quickFilter;

  const hasDesignLanguage = useHasDesignLanguageAttribute();
  const isPhone = useMediaQuery(LIST_PAGE_PHONE_MEDIA_QUERY);
  // Design language: "Filter" opens and closes the panel (GST-56, GST-80); the icon says which. Wider screens keep
  // "Open filters" / "Close filters" unless the page asks for the short label at every width.
  const showsShortFilterLabel = hasDesignLanguage && (isPhone || compactFilterButton);
  const showsQuickFilter = hasDesignLanguage && isPhone && !!renderQuickFilter && !!applyFilters;

  const [selectorFilter, setSelectorFilter] = useState<ListPageSelectorFilter<any>>();
  const [dateRangeFilter, setDateRangeFilter] = useState<ListPageDateRangeFilter>();

  // 4.0: the panel's open state lives in the `showFilters` query param (history.replaceState). With
  // `onShowFiltersChange` the host owns it; the URL binding then never writes, as its own value never changes.
  const [urlShowFilters, setUrlShowFilters] = useBindQueryParamToState<boolean>('showFilters', false);
  const showFilters = onShowFiltersChange ? (showFiltersProp ?? false) : urlShowFilters;
  const setShowFilters = onShowFiltersChange ?? setUrlShowFilters;

  const reducerValue = listState ?? NO_LIST_PAGE_STATE;

  useHandleAutomaticFilterRequests(
    filters,
    () => {
      refreshFunction();
    },
    reducerValue as Record<string, any>,
  );

  const initialLoad = !!(reducerValue?.initialLoad ?? false);
  const filtersQuery = convertStateFiltersToQueryParams(filters.elements, reducerValue);

  // Add the delayed loading state
  const isLoading = reducerValue?.itemsRequestLoading ?? false;
  const showLoading = useDelayedLoading(isLoading, 250);

  useEffect(() => {
    //selector

    const selectorFilter = filters.elements.find(
      ({ type }) => type === ListPageFilterType.Selector,
    ) as ListPageSelectorFilter<any>;

    if (selectorFilter) {
      setSelectorFilter(selectorFilter);
    }

    //date range
    const dateFilter = filters.elements.find(
      ({ type }) => type === ListPageFilterType.DateRange,
    ) as ListPageDateRangeFilter;

    if (dateFilter) {
      setDateRangeFilter(dateFilter);
    }
  }, [filters]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: rc-webapp's deps, pinned by _ListPage.characterization.spec.tsx
  useEffect(() => {
    // If automatic request for data is off, the on page load, trigger an initial load.
    if (!filters.automaticRequest) {
      refreshFunction();
    }
  }, []);

  // Use the extracted hook for handling automatic filter requests

  // biome-ignore lint/correctness/useExhaustiveDependencies: rc-webapp's deps, pinned by _ListPage.characterization.spec.tsx
  useEffect(() => {
    if (filters.automaticRequest || initialLoad) {
      refreshFunction();
    } else {
      listActions?.setFiltersModified(true);
    }
  }, [filtersQuery]);

  const onApplyFilters = async () => {
    await refreshFunction();
    listActions?.setFiltersModified(false);
  };

  const onClearFilters = async () => {
    //TODO check how it behaves on different filters other than BOOLEAN
    const clonedFilters = JSON.parse(JSON.stringify(reducerValue.filters));

    Object.keys(clonedFilters).forEach((key) => {
      if (typeof clonedFilters[key] === 'object') {
        Object.keys(clonedFilters[key]).forEach((subKey) => {
          clonedFilters[key][subKey] = false;
        });
      } else {
        clonedFilters[key] = false;
      }
    });

    // Dispatch the updated filters to Redux
    listActions?.setFilters(clonedFilters);

    // Optionally reset filtersModified flag
    listActions?.setFiltersModified(false);

    // Optionally call a refresh function
    // await refreshFunction();
  };

  const filtersCheckboxGroup = () => {
    // biome-ignore lint/suspicious/useIterableCallbackReturn: rc-webapp's switch; an unknown filter type renders nothing
    return filters.elements.map((filter, index: number) => {
      switch (filter.type) {
        case ListPageFilterType.Checkbox:
          return (
            <ListPageCheckboxGroup
              // biome-ignore lint/suspicious/noArrayIndexKey: rc-webapp's keys; the filter list is static per page
              key={index}
              filter={filter as ListPageCheckboxFilter<unknown>}
              listState={listState}
              listActions={listActions}
              skipSetFiltersModified={skipSetFiltersModified}
            />
          );
        case ListPageFilterType.Switch:
          return (
            <ListPageSwitchGroup
              // biome-ignore lint/suspicious/noArrayIndexKey: rc-webapp's keys; the filter list is static per page
              key={index}
              filter={filter as ListPageSwitchFilter}
              listState={listState}
              listActions={listActions}
              skipSetFiltersModified={skipSetFiltersModified}
            />
          );
        case ListPageFilterType.Radio:
          return (
            <ListPageRadioGroup
              // biome-ignore lint/suspicious/noArrayIndexKey: rc-webapp's keys; the filter list is static per page
              key={index}
              filter={filter as ListPageRadioFilter}
              listState={listState}
              listActions={listActions}
              skipSetFiltersModified={skipSetFiltersModified}
            />
          );
        default:
          // TODOOOO throw error
          break;
      }
    });
  };

  /**
   * No Filters
   */
  if (!filters.elements.length || initialLoad) {
    return null;
  }

  /**
   * Return view
   * ---
   */
  return (
    <PageSection
      testId={testId ?? 'ListPage_Actions'}
      className={classNames(styles.container, headerShowBottomLine ? styles.line : undefined)}
      background={PageSectionBackground.transparent}
      noDefaultPadding={true}
    >
      <div className={styles.headerBottom}>
        {showsQuickFilter && renderQuickFilter && applyFilters && (
          <div className={styles.quickFilter} data-testid={'list-page-quick-filter'}>
            <QuickFilterSlot
              renderQuickFilter={renderQuickFilter}
              listState={reducerValue}
              listActions={listActions}
              applyFilters={applyFilters}
            />
          </div>
        )}
        <Render if={headerFiltersDisplayMode === 'checkbox'}>
          <div className={styles.checkboxesContainer}>{filtersCheckboxGroup()}</div>
        </Render>
        <div className={styles.filterSlot}>
          <Render if={headerFiltersDisplayMode === 'button'}>
            <Button
              type={ButtonTypes.muted}
              size={ButtonSizes.extraLarge}
              className={styles.showFilters}
              testId={'list-page-open-filters'}
              iconLeft={showFilters ? IconNames.close : IconNames.filter}
              onClick={() => {
                setShowFilters(!showFilters);
              }}
            >
              {showsShortFilterLabel ? 'Filter' : showFilters ? 'Close filters' : 'Open filters'}
            </Button>
          </Render>
          <Render if={!!props?.slots?.filterSlot}>{props.slots?.filterSlot}</Render>
          {headerRefreshAction && <ListPageRefreshButton action={headerRefreshAction} />}
        </div>
        <Render if={!headerActionsCustomSection}>
          <ListPageDateRangePicker filter={dateRangeFilter} {...props} />
          <ListPageSelector filter={selectorFilter} {...props} />
        </Render>
        <Render if={!!headerActionsCustomSection}>{headerActionsCustomSection}</Render>
      </div>

      <Collapse open={showFilters ?? false} className={styles.collapsedContainer}>
        <div className={classNames(styles.checkboxesContainer, styles.line)}>
          {filtersCheckboxGroup()}
          <div className={styles.actionBtns}>
            <Render if={!filters.automaticRequest}>
              <Button
                size={ButtonSizes.extraLarge}
                className={styles.mt2}
                onClick={onApplyFilters}
                isLoading={showLoading}
                disabled={!(reducerValue['filtersModified'] ?? false) || isLoading}
              >
                {'Apply filters'}
              </Button>
              <Render if={filters.clearFiltersBtn}>
                <Button
                  type={ButtonTypes.muted}
                  size={ButtonSizes.extraLarge}
                  className={styles.mt2}
                  iconLeft={IconNames.filter}
                  onClick={onClearFilters}
                >
                  {'Clear filters'}
                </Button>
              </Render>
            </Render>
          </div>
        </div>
      </Collapse>
      {headerBottomSection}
    </PageSection>
  );
};
