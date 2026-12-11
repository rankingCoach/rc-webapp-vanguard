import { ListPageFilterType } from "@common/ListPage/ListPageFilters/ListPageFilter";
import type { ListPageFilters } from "@common/ListPage/ListPageFilters/ListPageFilters";

/**
 * Whether one filter's value in the slice narrows the list: a ticked option (`true`), a chosen value (a non-empty
 * string) or a date bound. `false`, `null`, empty objects and the "null" string the URL binding writes do not.
 */
const isListPageFilterValueSet = (filterValue: unknown): boolean => {
  if (filterValue === true) {
    return true;
  }
  if (typeof filterValue === "string") {
    return filterValue !== "" && filterValue !== "null";
  }
  if (typeof filterValue === "number") {
    return true;
  }
  if (filterValue && typeof filterValue === "object") {
    return Object.values(filterValue).some(isListPageFilterValueSet);
  }
  return false;
};

/** The filter elements that narrow the list. A selector (the sort order) only orders it. */
const getNarrowingFilterElements = (filters?: ListPageFilters) =>
  (filters?.elements ?? []).filter((element) => element.type !== ListPageFilterType.Selector);

/** True when any filter of the page narrows the list (P12: an empty list then means "no match", not "the end"). */
export const hasActiveListPageFilters = (filters?: ListPageFilters, stateFilters?: Record<string, unknown>): boolean =>
  getNarrowingFilterElements(filters).some((element) => isListPageFilterValueSet(stateFilters?.[element.queryParam]));

/** The slice's filters with every narrowing filter removed; the sort order stays (P12's reset). */
export const buildListPageFiltersWithoutNarrowingFilters = (
  filters?: ListPageFilters,
  stateFilters?: Record<string, unknown>,
): Record<string, unknown> => {
  const narrowingQueryParams = new Set(getNarrowingFilterElements(filters).map((element) => element.queryParam));
  return Object.fromEntries(
    Object.entries(stateFilters ?? {}).filter(([queryParam]) => !narrowingQueryParams.has(queryParam)),
  );
};
