import { describe, expect, it } from "vitest";
import { ListPageFilterType } from "@common/ListPage/ListPageFilters/ListPageFilter";
import type { ListPageFilters } from "@common/ListPage/ListPageFilters/ListPageFilters";
import { buildListPageFiltersWithoutNarrowingFilters, hasActiveListPageFilters } from "./list-page-active-filters";

const FILTERS: ListPageFilters = {
  automaticRequest: false,
  elements: [
    { name: "Sentiment", type: ListPageFilterType.Checkbox, queryParam: "sentiment" },
    { name: "Date", type: ListPageFilterType.DateRange, queryParam: "created" },
    { name: "Sort", type: ListPageFilterType.Selector, queryParam: "orderBy" },
  ],
};

describe("hasActiveListPageFilters (P12)", () => {
  it("is false without filters in the slice", () => {
    expect(hasActiveListPageFilters(FILTERS, {})).toBe(false);
    expect(hasActiveListPageFilters(FILTERS, undefined)).toBe(false);
  });

  it("is false when every option is unticked and the date range has no bounds", () => {
    expect(hasActiveListPageFilters(FILTERS, { sentiment: { bad: false }, created: { from: null, to: null } })).toBe(
      false,
    );
  });

  it("is true for a ticked option", () => {
    expect(hasActiveListPageFilters(FILTERS, { sentiment: { bad: true } })).toBe(true);
  });

  it("is true for a date bound", () => {
    expect(hasActiveListPageFilters(FILTERS, { created: { from: "2026-11-01", to: null } })).toBe(true);
  });

  it("ignores the sort order and the 'null' string of the URL binding", () => {
    expect(hasActiveListPageFilters(FILTERS, { orderBy: "newest", created: { from: "null", to: "null" } })).toBe(false);
  });

  it("ignores slice keys that are no filter of the page", () => {
    expect(hasActiveListPageFilters(FILTERS, { SHOW_POSTS_WITH_COMMENTS: { REPO_TYPE: true } })).toBe(false);
  });
});

describe("buildListPageFiltersWithoutNarrowingFilters (P12)", () => {
  it("removes every narrowing filter and keeps the sort order and other keys", () => {
    expect(
      buildListPageFiltersWithoutNarrowingFilters(FILTERS, {
        sentiment: { bad: true },
        created: { from: "2026-11-01", to: "2026-11-30" },
        orderBy: "newest",
        SHOW_POSTS_WITH_COMMENTS: { REPO_TYPE: true },
      }),
    ).toEqual({ orderBy: "newest", SHOW_POSTS_WITH_COMMENTS: { REPO_TYPE: true } });
  });

  it("returns an empty object without filters in the slice", () => {
    expect(buildListPageFiltersWithoutNarrowingFilters(FILTERS, undefined)).toEqual({});
  });
});
