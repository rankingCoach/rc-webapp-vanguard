import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { EntityListPage } from './EntityListPage';
import { ColumnSearch as _ColumnSearch } from './stories/ColumnSearch.story';
import { ColumnSort as _ColumnSort } from './stories/ColumnSort.story';
import { CustomFilters as _CustomFilters } from './stories/CustomFilters.story';
import { CustomSearchCell as _CustomSearchCell } from './stories/CustomSearchCell.story';
import { Default as _Default } from './stories/Default.story';
import { DisablePageSection as _DisablePageSection } from './stories/DisablePageSection.story';
import { EmptyState as _EmptyState } from './stories/EmptyState.story';
import { ErrorState as _ErrorState } from './stories/ErrorState.story';
import { GlobalSearch as _GlobalSearch } from './stories/GlobalSearch.story';
import { HeaderActions as _HeaderActions } from './stories/HeaderActions.story';
import { IndexColumn as _IndexColumn } from './stories/IndexColumn.story';
import { InfiniteScroll as _InfiniteScroll } from './stories/InfiniteScroll.story';
import { InitialLoading as _InitialLoading } from './stories/InitialLoading.story';
import { NoSearchResults as _NoSearchResults } from './stories/NoSearchResults.story';
import { Refetching as _Refetching } from './stories/Refetching.story';
import { SlowNetwork as _SlowNetwork } from './stories/SlowNetwork.story';
import { StickyToolbar as _StickyToolbar } from './stories/StickyToolbar.story';
import { ViewToggle as _ViewToggle } from './stories/ViewToggle.story';
import { WithGridCard as _WithGridCard } from './stories/WithGridCard.story';

const COMPONENT_DOCS = `
## What is EntityListPage?

\`EntityListPage\` is the drop-in page-level component we use for **admin/CRUD list screens** —
the kind that show a server-driven list of records (cron jobs, campaigns, users, integrations…) and
need search, sorting, filtering, and pagination without each team reinventing the wheel.

You give it a query hook, a set of columns, and a few labels — it gives you back a complete page
with a header, toolbar, table (and optional card grid), skeletons, empty/error states, and infinite
scroll. All filter and sort state is persisted automatically so the page feels stable across reloads.

## What you get out of the box

- **Page header** with title, description, and an optional action slot (e.g. a *"Create new"* button).
- **Toolbar** with global search, sort dropdown, table/grid view toggle, and a collapsible filters panel.
- **Table view** with sticky header, click-to-sort columns, and an optional per-column search row.
- **Grid/card view** for screens where cards read better than rows.
- **Infinite scroll** — pages load as the user scrolls, with a small loader at the bottom.
- **Skeletons, empty states, and error alerts** handled for you.
- **Filter & view persistence** — search/sort/filters and the view mode all stick around in localStorage.

## How you use it

At a high level you pass three things:

1. A **config** that wires up the query hook, columns, search fields, sort options, and page size.
2. A **title** and (optionally) **description** for the page header.
3. **Empty-state messages** so users see the right copy when there's nothing to show.

\`\`\`tsx
<EntityListPage
  config={config}
  title="Marketing Campaigns"
  description="All campaigns across your accounts."
  headerActions={<Button onClick={onCreate}>Create campaign</Button>}
  emptyState={{
    noItemsMessage: "No campaigns yet.",
    noResultsMessage: "No campaigns match your search.",
  }}
/>
\`\`\`

Everything else — debouncing the search box, switching to fulltext when relevant, resetting
pagination when filters change, showing the right skeleton size — is handled internally.

## When to use it

Reach for \`EntityListPage\` whenever a screen lists homogeneous records from the backend and
needs **at least one of**: column sort, free-text search, per-column filters, infinite scroll,
or a table/card view toggle. If your page is a tiny static list with none of that, a plain
table is lighter — don't pull this in just for the look.

## About the stories

The demos below run against a **mocked dataset** (marketing campaigns) and a mock query hook,
so you can play with every feature — search, sort, pagination, view toggle — without any
backend. Each story isolates one feature or state so you can see exactly what it looks and
feels like in the wild.

> Want the full developer reference (props, config fields, OData behavior, stability rules)?
> See [\`README.md\`](?path=/docs/components-_common-entitylistpage--docs) in the component folder.
`;

const baseMeta = SbDecorator({
  title: 'Components/_common/EntityListPage',
  component: EntityListPage,
  opts: {
    maxWidth: '1200px',
    shouldPersist: false,
  },
});

export default {
  ...baseMeta,
  parameters: {
    ...baseMeta.parameters,
    docs: {
      description: {
        component: COMPONENT_DOCS,
      },
    },
  },
};

export const Default = { ..._Default };
// Storybook reads tags only as literals in this file: the spread copies of the split stories repeat them.
export const InitialLoading = { ..._InitialLoading, tags: ['!test'] };
export const Refetching = { ..._Refetching };
export const SlowNetwork = { ..._SlowNetwork, tags: ['!test'] };
export const ErrorState = { ..._ErrorState };
export const EmptyState = { ..._EmptyState };
export const NoSearchResults = { ..._NoSearchResults };
export const GlobalSearch = { ..._GlobalSearch };
export const ColumnSearch = { ..._ColumnSearch };
export const ColumnSort = { ..._ColumnSort };
export const InfiniteScroll = { ..._InfiniteScroll, tags: ['!test', 'broken'] };
export const ViewToggle = { ..._ViewToggle };
export const WithGridCard = { ..._WithGridCard };
export const CustomSearchCell = { ..._CustomSearchCell };
export const CustomFilters = { ..._CustomFilters };
export const IndexColumn = { ..._IndexColumn };
export const DisablePageSection = { ..._DisablePageSection, tags: ['!test'] };
export const HeaderActions = { ..._HeaderActions };
export const StickyToolbar = { ..._StickyToolbar, tags: ['!test'] };
