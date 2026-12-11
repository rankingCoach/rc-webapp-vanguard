# EntityListPage

A reusable list page for admin/CRUD-style screens. Wraps a query hook in a paginated, filterable, sortable table (with optional card grid) and handles toolbar, infinite scroll, session-persisted filters, empty/error states, and skeletons.

Import:

```ts
import { EntityListPage } from "@common/EntityListPage";
import type { EntityListConfig, ColumnDef, SortOption, SearchFieldDef } from "@common/EntityListPage";
```

---

## When to use

Reach for `EntityListPage` whenever an admin screen shows a server-driven list of homogeneous records and needs at least one of: column sort, free-text search, per-column filtering, infinite scroll, or a switchable card/table view.

If the page is a one-off without sort/search/pagination, render a plain table — this component is not lighter than that.

---

## Minimal example

```tsx
import { EntityListPage } from "@common/EntityListPage";
import type { EntityListConfig, ColumnDef, SearchFieldDef, SortOption } from "@common/EntityListPage";

const SEARCH_FIELDS: SearchFieldDef[] = [{ field: "name" }];
const SORT_OPTIONS: SortOption[] = [{ key: "name", label: "Name" }];

const columns: ColumnDef<Widget>[] = [
  {
    key: "name",
    header: "Name",
    type: "custom",
    width: "minmax(160px, 1.5fr)",
    sortable: true,
    searchable: true,
    render: (widget) => <Text translate={false}>{widget.name}</Text>,
  },
  // ...
];

const config: EntityListConfig<typeof useGetWidgetsQuery, Widget> = {
  id: "admin.widgets",
  useListQuery: useGetWidgetsQuery,
  extractItems: (data) => data.widgets,
  getItemKey: (w) => String(w.id),
  searchFields: SEARCH_FIELDS,
  sortOptions: SORT_OPTIONS,
  defaultSort: { key: "name", direction: "asc" },
  pageSize: 50,
  columns,
};

export const WidgetsList = () => (
  <EntityListPage
    config={config}
    title="Widgets"
    description="Manage widget configuration."
    emptyState={{
      noItemsMessage: "No widgets found.",
      noResultsMessage: "No widgets match your search.",
    }}
  />
);
```

Memoize `columns` and `config` with `useMemo` whenever they reference closure state (status overrides, callbacks, etc.) — see [Stability rules](#stability-rules-important) below.

---

## Architecture

```
EntityListPage
├── PageSection (title / description / header actions)
└── EntityListPageContent
    ├── EntityListToolbar          ← global search, sort, view toggle, filters
    ├── EntityListBody
    │   ├── EntityListTable        ← sticky header, column search row, grid layout
    │   ├── EntityListGrid         ← card view (only when gridCard supplied)
    │   ├── EntityListSkeleton     ← loading placeholders
    │   └── EntityListEmpty        ← no-items / no-results state
    └── sentinel <div>              ← IntersectionObserver triggers loadMore
```

State flows through `useEntityList(config)`:

- `usePersistedFilters` — session storage; survives reloads within the tab.
- `useLocalStorageState` — persists `displayMode` (grid/table) across sessions.
- `useDebouncedValue` — debounces global + column search and sort by `debounceMs` (default 350 ms). UI reflects values immediately; queries fire after the debounce settles, so rapid filter changes don't kick off requests that cancel each other.
- `useInfiniteAccumulator` — calls `useListQuery`, accumulates pages, resets on filter changes via `resetKey`. Also returns `latestPageResponse`, the last settled response unchanged, for values a list endpoint carries next to its rows (the projects list, for one, names the account's current project there).
- `useInfiniteScrollSentinel` — fires `loadMore` when the sentinel scrolls into view.

The hook returns the full view-model (items, loading flags, filter setters, sort, sentinel ref). You can also import `useEntityList` and render a custom shell.

---

## Configuration reference

### `EntityListConfig<THook, TItem>`

| Field | Required | Type | Purpose |
| --- | --- | --- | --- |
| `id` | yes | `string` | Stable key used for storage namespacing (`entityList.<id>.layout` / `.filters`). |
| `useListQuery` | yes | `THook` (RTK Query or custom) | Receives `{ filters, orderBy, top, skip, ...staticArgs }`; returns `{ data, isLoading, isFetching, isError, error, refetch }`. |
| `extractItems` | yes | `(data) => TItem[]` | Pulls the array out of the query response. **Must be stable** (module-scope or `useCallback`). |
| `getItemKey` | yes | `(item) => string` | React `key`. |
| `searchFields` | yes | `SearchFieldDef[]` | Fields the global search bar targets. Builds `field eq '*needle*'` (or `ft`/`fb` if specified). |
| `buildSearchFilter` | no | `(query) => string` | Override the OData-string the global search emits. Use when your API expects something non-standard. |
| `sortOptions` | yes | `SortOption[]` | Options for the sort `<Select>` shown in grid mode. Table mode sorts via clickable headers. |
| `defaultSort` | no | `SortState` | Default sort key + direction. |
| `pageSize` | no | `number` (default `50`) | `top` query arg per page. `hasMore` = last page returned `>= pageSize`. |
| `staticArgs` | no | `Partial<HookFirstArg<THook>>` | Args merged into every query call (e.g. `{ businessId: 42 }` or `{ filters: "isDeleted eq false" }`). Static `filters` are AND-ed with user filters. |
| `skip` | no | `boolean` | Forwarded as the query hook's `skip` option — gates the request entirely. |
| `columns` | yes | `ColumnDef<TItem>[]` | See below. Drives both table columns and skeletons. |
| `gridCard` | no | `ComponentType<{ item: TItem }>` | Card renderer. Presence enables the view toggle. Without it, table-only. |
| `pendingItemCards` | no | `ReactNode` | Cards for items the query result does not contain yet (e.g. an upload the server accepted while the listing still answers without it). Rendered as the first cards of the grid, and kept while the list refetches or is empty. The host drops them once `onItemsChange` reports the real items. |
| `layoutStorageKey` | no | `string` | Override the localStorage key for `displayMode`. Defaults to `entityList.<id>.layout`. |
| `filterStorageKey` | no | `string` | Override the localStorage key for filters. Defaults to `entityList.<id>.filters`. |
| `defaultDisplayMode` | no | `"grid" \| "table"` | First-load mode if nothing stored. Defaults to `"table"`. |
| `debounceMs` | no | `number` (default `350`) | Debounce for all filter inputs (search, sort). |
| `tableLayout` | no | `{ showIndexColumn?, tableBreakpoint? }` | `showIndexColumn` adds a 40 px `#` column. `tableBreakpoint` controls when the table swaps in for cards (`"md"` ≥ 768 px, `"lg"` ≥ 1024 px). |

### `ColumnDef<TItem>`

| Field | Type | Purpose |
| --- | --- | --- |
| `key` | `string` | Identifier for sort/search state. Also the OData field unless overridden. |
| `header` | `string` | Translated by the toolbar/header. |
| `type` | `"string" \| "number" \| "currency" \| "boolean" \| "image" \| "date" \| "custom" \| "actions"` | Picks the default cell renderer. For anything non-trivial, use `"custom"` + `render`. |
| `width` | `string` (CSS grid) | E.g. `"minmax(160px, 1.5fr)"` or `"80px"`. Used in the table's `grid-template-columns`. |
| `sortable` | `boolean` | Enables click-to-sort on the header. Uses `sortField` if set, else `key`. |
| `searchable` | `boolean` | Renders a per-column search input in the table's sticky search row. |
| `searchPlaceholder` | `string` | Placeholder for that input. Defaults to `Filter <header>...`. |
| `searchOperator` | `FilterOperator` (default `"eq"`) | OData op for column filter. Use `"ft"`/`"fb"` only when the API has a FULLTEXT/vector index. |
| `similaritySearch` | `boolean` (default `true`) | When `searchOperator === "eq"`, wraps value in `*…*` for substring match. Set `false` for exact equality. |
| `SearchCell` | `ComponentType<SearchCellProps>` | Render a custom search input (e.g. a dropdown) instead of a text field. |
| `filterField` | `string` | Override the OData field name used in the filter expression. |
| `sortField` | `string` | Override the OData field name used in `orderBy`. |
| `render` | `(item) => ReactNode` | Custom cell renderer. |
| `accessor` | `(item) => unknown` | Value extractor for non-custom types when the field name isn't a direct key. |
| `align` | `"left" \| "center" \| "right"` | Cell + header alignment. |
| `className` | `string` | Extra class on the cell. |
| `currencyCode` / `dateFormat` / `imageSize` | various | Hints for the built-in `currency`/`date`/`image` renderers. |

### `SearchFieldDef`

```ts
{ field: "name", operator?: "eq" }       // global search builds: name eq '*foo*'
{ field: "title", operator: "ft" }       // builds: title ft 'foo'  — requires FULLTEXT index server-side
```

Multiple fields are OR-ed: `(name eq '*foo*' or description eq '*foo*')`.

### `EntityListPageProps`

| Prop | Required | Purpose |
| --- | --- | --- |
| `config` | yes | The config above. |
| `title` | yes | Page title (also used in the search placeholder). |
| `description` | no | Subtitle under the title. |
| `headerActions` | no | Right-aligned node in the page header (e.g. "Add new" button). |
| `belowHeader` | no | Node rendered above the toolbar, inside the page section. |
| `aboveList` | no | Node rendered between the toolbar and the list (scrolls with the list). |
| `filters` | no | Node rendered inside the toolbar's collapsible filters panel (toggled by the "Filters" button). |
| `emptyState` | no | `{ noItemsMessage, noResultsMessage, actionLabel, onAction, icon }`. |
| `disablePageSection` | no | Skip the Vanguard `PageSection` wrapper — useful when embedding inside another shell. |

---

## Stability rules (important)

`useInfiniteAccumulator` resets pagination whenever `resetKey` changes, and the in-dev warning fires if `extractItems` identity changes between renders. To avoid silent re-fetches and dropped pages:

1. **Define `searchFields`, `sortOptions`, `extractItems` at module scope.** Don't inline them in the component body.
2. **`useMemo` the `columns` array** if it closes over component state or callbacks. Memoize callbacks with `useCallback`.
3. **`useMemo` the `config` object** — its `columns` reference must be stable.
4. **Don't pass a new `staticArgs` object every render.** If it's static, define it at module scope; if it depends on state, memoize it.

[CronJobsList.tsx](../../admin/configuration/CronJobs/CronJobsList.tsx) is the canonical reference.

---

## Search & filter behavior

- **Global search** (toolbar) emits `(field1 eq '*q*' or field2 eq '*q*')` against `searchFields`. Use `buildSearchFilter` to override.
- **Column search** (table sticky row) emits `field eq '*q*'` per column, AND-ed together. Operator and similarity are per-column.
- **Static filters** from `staticArgs.filters` are AND-ed with everything.
- **Fulltext / vector search**: Only set `searchOperator: "ft"` (or `"fb"`) when the backing entity has a FULLTEXT or VECTOR index. The hook auto-switches `orderBy` to `<field>Score desc, id asc` when a fulltext-flagged field has a value — wrong on indexless fields. Default to `"eq"` with similarity.
- **Server vs. client filtering**: The component just produces an OData query string. Whether filtering happens on the server or in a client-side adapter depends on the query hook you pass. [CronJobs.useListQuery.ts](../../admin/configuration/CronJobs/CronJobs.useListQuery.ts) shows a client-side adapter for an unfiltered endpoint.
- **Persisted filters** live in `localStorage` under `entityList.<id>.filters` — search, column filters and sort survive reloads AND new tabs, same as the view mode under `entityList.<id>.layout`.

---

## Common patterns

### Toggle action column

```tsx
{
  key: "actions",
  header: "Actions",
  type: "actions",
  width: "64px",
  align: "center",
  render: (item) => (
    <IconButton icon={IconNames.edit} message="Edit" onClick={() => onEdit(item)} />
  ),
}
```

### Long text with popover

Use the helper pattern from CronJobs:

```ts
import { renderLongTextCell } from "./CronJobs.helpers";

{ key: "description", header: "Description", type: "custom", render: (x) => renderLongTextCell(x.description, 88) }
```

### Date column with relative time

```ts
{ key: "createdAt", header: "Created", type: "custom", width: "140px", sortable: true, align: "center",
  render: (x) => renderDateCell(x.createdAt) }
```

### Custom search input (e.g. dropdown)

```ts
const StatusSearchCell = ({ value, onChange }: SearchCellProps) => (
  <Select label={false} value={value} options={STATUS_OPTIONS} onChange={(e) => onChange(String(e.target.value))} />
);

{ key: "status", header: "Status", searchable: true, SearchCell: StatusSearchCell, render: (x) => <StatusBadge ... /> }
```

### Custom shell (no `EntityListPage` wrapper)

Use `useEntityList` directly to compose your own layout — handy for split panes or embedded lists.

---

## Validation checklist

When wiring a new list page:

- [ ] `extractItems`, `searchFields`, `sortOptions` at module scope.
- [ ] `columns` and `config` memoized.
- [ ] Each `column.width` set — without it the column defaults to `1fr` and the grid layout looks off.
- [ ] `searchable` columns have a `searchPlaceholder`.
- [ ] `searchOperator: "ft"`/`"fb"` only used when the entity has a FULLTEXT/VECTOR index.
- [ ] `pageSize` matches the backend's max page size.
- [ ] `emptyState.noItemsMessage` and `noResultsMessage` both provided.
- [ ] Lint clean: `npx eslint --max-warnings=0 <files>`.
- [ ] Types clean: `npx tsc -p tsconfig.default.json --noEmit`.
- [ ] Manually verified: global search narrows, per-column searches narrow, sort flips, infinite scroll loads, clear-all resets.

---

## Reference implementation

[CronJobsList.tsx](../../admin/configuration/CronJobs/CronJobsList.tsx) + [CronJobsColumns.tsx](../../admin/configuration/CronJobs/CronJobsColumns.tsx) + [CronJobs.useListQuery.ts](../../admin/configuration/CronJobs/CronJobs.useListQuery.ts) is the canonical end-to-end example, including a client-side OData adapter on top of a Redux store.
