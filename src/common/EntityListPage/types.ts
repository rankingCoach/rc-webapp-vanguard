import type { PageSectionProps } from '@vanguard/PageSection/PageSection';
import type { ComponentType, ReactNode } from 'react';

export type ColumnType = 'string' | 'number' | 'currency' | 'boolean' | 'image' | 'date' | 'custom' | 'actions';

export type FilterOperator = 'eq' | 'ne' | 'gt' | 'ge' | 'lt' | 'le' | 'in' | 'bw' | 'ft' | 'fb';

export interface SearchCellProps {
  value: string;
  onChange: (value: string) => void;
}

export interface ColumnDef<TItem> {
  key: string;
  header: string;
  type?: ColumnType;
  width?: string;
  sortable?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
  accessor?: (item: TItem) => unknown;
  render?: (item: TItem) => ReactNode;
  currencyCode?: string;
  dateFormat?: Intl.DateTimeFormatOptions;
  imageSize?: { width: number; height: number };
  align?: 'left' | 'center' | 'right';
  className?: string;
  similaritySearch?: boolean;
  searchOperator?: FilterOperator;
  SearchCell?: ComponentType<SearchCellProps>;
  /**
   * Renders the column's header cell instead of its `header` label — for a column whose header is
   * itself a control (e.g. a select-all checkbox over the current page). The host owns the control's
   * state, so this takes no props; `header` stays required as the column's name for the search row's
   * placeholder and for the screen reader. A column that sets none renders exactly as before.
   */
  HeaderCell?: ComponentType;
  filterField?: string;
  sortField?: string;
}

export interface SortOption {
  key: string;
  label: string;
}

export interface SortState {
  key: string;
  direction: 'asc' | 'desc';
}

export type DisplayMode = 'grid' | 'table';

/** `panel`: the list in one page section. `cards`: on the page background, see `EntityListPageProps.layout`. */
export type EntityListLayout = 'panel' | 'cards';

export interface ODataQueryArgs {
  skip?: number;
  top?: number;
  skiptoken?: string;
  orderBy?: string;
  filters?: string;
  expand?: string;
  select?: string;
  noCache?: boolean;
}

export interface UseQueryResult<TData> {
  data?: TData;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  error?: unknown;
  refetch: () => unknown;
}

export type UseListQueryHook = (arg: any, options?: any) => UseQueryResult<any>;

/**
 * Pagination strategy for the entity list.
 * - `infinite` (default): IntersectionObserver-driven append, no pager UI.
 * - `prev-next`: simple back/next pager. We don't fetch the total item count —
 *   "next" disables itself when the latest fetch returns fewer rows than the
 *   page size (i.e. the server gave us a partial last page).
 *
 * `defaultPageSize` overrides the top-level `config.pageSize` for the initial
 * page; the user can then pick a different size from `pageSizeOptions` (when
 * provided, the pager renders a "<n> per page" dropdown on its left).
 */
export type PaginationConfig =
  | { mode: 'infinite' }
  | {
      mode: 'prev-next';
      defaultPageSize?: number;
      pageSizeOptions?: number[];
    };

export type ListResponseOf<THook extends UseListQueryHook> =
  ReturnType<THook> extends { data?: infer TData } ? TData : never;

export type HookFirstArg<THook extends UseListQueryHook> = Parameters<THook>[0] extends infer A
  ? Extract<A, object>
  : never;

export interface SearchFieldDef {
  field: string;
  operator?: FilterOperator;
}

export interface EmptyStateConfig {
  noItemsMessage?: string;
  noResultsMessage?: string;
  /** Optional secondary line shown under `noItemsMessage` (the "no items yet" branch only). */
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: ReactNode;
}

export interface EntityListConfig<THook extends UseListQueryHook, TItem> {
  id: string;
  useListQuery: THook;
  extractItems: (data: NonNullable<ListResponseOf<THook>>) => TItem[];
  getItemKey: (item: TItem) => string;
  /**
   * When set, table rows become clickable and invoke this with the row's item (e.g. to open
   * a detail modal). Clicks inside the `actions` cell are ignored so row menus still work.
   */
  onRowClick?: (item: TItem) => void;
  /**
   * Fired whenever the loaded item list changes (initial load, infinite-scroll append, page
   * change). Lets the host read the ordered, currently-loaded items — e.g. to drive prev/next
   * navigation in a detail modal opened from a row/card.
   */
  onItemsChange?: (items: TItem[]) => void;
  searchFields: SearchFieldDef[];
  buildSearchFilter?: (query: string) => string;
  /**
   * Filter and sort entirely on the client from the full set the query returns,
   * sending no search-derived OData `filters`/`orderBy` to the query hook and
   * disabling infinite pagination (single page). Use for endpoints that return a
   * bounded, pre-aggregated set (e.g. rows grouped client-side) where server-side
   * OData paging does not apply. Requires column `accessor`s — they supply each
   * item's searchable/sortable value.
   */
  clientFilter?: boolean;
  sortOptions: SortOption[];
  defaultSort?: SortState;
  pageSize?: number;
  staticArgs?: Partial<HookFirstArg<THook>>;
  skip?: boolean;
  columns: ColumnDef<TItem>[];
  gridCard?: ComponentType<{ item: TItem }>;
  /**
   * Card-shaped skeleton rendered in place of `gridCard` while loading (initial load and
   * "load more"). Lets a grid show placeholders that match its real card silhouette instead
   * of the generic text-line skeleton. Rendered inside the same column layout as the real
   * grid (honours `gridColumns`), so there's no layout shift when data lands. Requires `gridCard`.
   */
  gridCardSkeleton?: ComponentType;
  /**
   * Cards for items the user has just created that the query result does not contain yet — e.g. an
   * image the upload endpoint has accepted while the listing endpoint still answers without it.
   * Rendered as the FIRST cards of the grid, and kept on screen while the list refetches and while
   * it is empty, so the new item holds a visible place from the moment the user created it until the
   * query returns it. The host removes them once its `onItemsChange` reports the real items.
   * Grid mode only (in table mode they show in the small-screen card fallback) — requires `gridCard`.
   */
  pendingItemCards?: ReactNode;
  /**
   * Lock the list to the card grid and hide the view toggle entirely (requires
   * `gridCard`). Use for surfaces that are grid-only by design — e.g. an image
   * gallery — where a table view doesn't make sense.
   */
  gridOnly?: boolean;
  /**
   * Force the card grid to a fixed number of equal columns
   * (`repeat(<this>, minmax(0, 1fr))`) instead of the default responsive auto-fill.
   * Steps down to 2 columns at ≤700px and 1 column at ≤500px. Requires `gridCard`.
   */
  gridColumns?: number;
  layoutStorageKey?: string;
  filterStorageKey?: string;
  defaultDisplayMode?: DisplayMode;
  debounceMs?: number;
  tableLayout?: {
    showIndexColumn?: boolean;
    tableBreakpoint?: 'md' | 'lg';
    /**
     * When true, the table grid expands to fill the available width instead of
     * shrinking to its content. Pair with `width: "1fr"` on one or more columns
     * in `columns[]` so the extra horizontal space gets absorbed.
     */
    fullWidth?: boolean;
    /**
     * When true, drop the wrapper's `max-height: 70vh` so the page scrolls as
     * a single surface (avoids the nested-scrollbar look). Horizontal scroll
     * still kicks in when columns overflow the wrapper width.
     */
    noMaxHeight?: boolean;
  };
  /** Pagination behaviour. Defaults to `{ mode: "infinite" }` when omitted. */
  pagination?: PaginationConfig;
}

export interface EntityListPageProps<THook extends UseListQueryHook, TItem> {
  config: EntityListConfig<THook, TItem>;
  title: string;
  description?: string;
  headerActions?: ReactNode;
  belowHeader?: ReactNode;
  /** Node rendered between the toolbar and the list; scrolls with the list. An element that renders nothing takes no room. */
  aboveList?: ReactNode;
  filters?: ReactNode;
  /** Placeholder of the global search input. Defaults to a plain "Search". */
  searchPlaceholder?: string;
  emptyState?: EmptyStateConfig;
  className?: string;
  disablePageSection?: boolean;
  /**
   * Passed through to the wrapping Vanguard `PageSection`. A list page that sits among the settings pages
   * uses `HeaderTypes.pageHeader` so its title and the space above it match them; without it the section
   * renders the tighter default header. Ignored when `disablePageSection` is set.
   */
  headerType?: PageSectionProps['headerType'];
  /** Passed through to the wrapping Vanguard `PageSection`. Ignored when `disablePageSection` is set. */
  roundedEdges?: PageSectionProps['roundedEdges'];
  /**
   * Pin the toolbar (search, filters, sort, view toggle) to the top while the list scrolls under it.
   * Requires the page to put this list inside a scroll container of its own — the bar pins to that,
   * and in plain page flow there is nothing for it to pin against. Pair it with
   * `tableLayout.noMaxHeight` so the table does not open a second scrollbar inside the first.
   * Panel layout only: the pinned bar paints the section's `--fn-bg`, which on the cards layout's page background
   * shows as a band — scroll only the list body there instead (`wrapListBody`).
   */
  stickyToolbar?: boolean;
  /**
   * Wraps everything below the toolbar (the rows or cards, the empty and error states, the pager) — for a page that
   * scrolls only the list while the toolbar stays above it, e.g. in the cards layout, where a pinned toolbar would
   * need a background of its own over the page background. Return the list body inside that scroll container; the
   * infinite-scroll sentinel inside it finds the container by itself.
   */
  wrapListBody?: (listBody: ReactNode) => ReactNode;
  /**
   * `panel` (default): title, toolbar and list together in one page section.
   * `cards`: a flat page (title, description and header actions above the content, no section around it); the
   * toolbar and the grid cards on the page background, the table and the empty / error states each in their own
   * card. The grid card brings its own surface. With `disablePageSection` the page brings its own header and the list
   * renders without title, description and header actions; `headerType` and `roundedEdges` do not apply.
   */
  layout?: EntityListLayout;
}
