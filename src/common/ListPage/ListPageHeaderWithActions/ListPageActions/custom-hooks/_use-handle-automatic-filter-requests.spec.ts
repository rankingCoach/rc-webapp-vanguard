// @vitest-environment jsdom

// import { describe, it, expect, vi, beforeEach } from "vitest";
import { vi } from "vitest";
import { useHandleAutomaticFilterRequests } from "./use-handle-automatic-filter-requests";
import { ListPageFilterType } from "@common/ListPage/ListPageFilters/ListPageFilter";
import { ListPageSwitchFilter } from "@common/ListPage/ListPageFilters/ListPageSwitchFilter";
import { ListPageCheckboxFilter } from "@common/ListPage/ListPageFilters/ListPageCheckboxFilter";
import { ListPageRadioFilter } from "@common/ListPage/ListPageFilters/ListPageRadioFilter";
import { ListPageDateRangeFilter } from "@common/ListPage/ListPageFilters/ListPageDateRangeFilter";
import { ListPageSelectorFilter } from "@common/ListPage/ListPageFilters/ListPageSelectorFilter";

// Mock dependency
vi.mock("@components/engagement/EngagementPosts/EngagementPostsList/custom-hooks/use-get-filters-from-state", () => ({
  useRetrieveQueryParamsFiltersFromState: vi.fn(),
}));

// Mock the useAppDispatch hook
vi.mock("@custom-hooks/use-app-dispatch", () => ({
  useAppDispatch: () => vi.fn(),
}));

import { useRetrieveQueryParamsFiltersFromState } from "@components/engagement/EngagementPosts/EngagementPostsList/custom-hooks/use-get-filters-from-state";
import { renderHook } from "@testing-library/react";

describe("useHandleAutomaticFilterRequests", () => {
  const mockOnShouldRefresh = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    (useRetrieveQueryParamsFiltersFromState as any).mockReset();
  });

  it("should not call onShouldRefresh if filtersQuery is null", () => {
    (useRetrieveQueryParamsFiltersFromState as any).mockReturnValue(null);

    const filters = {
      elements: [
        {
          automaticRequest: true,
          type: ListPageFilterType.Switch,
        },
      ],
    };

    //TODOADI ADD corect reducer value for tests
    renderHook(() => useHandleAutomaticFilterRequests(filters, mockOnShouldRefresh, {}));

    expect(mockOnShouldRefresh).not.toHaveBeenCalled();
  });

  it("should not call onShouldRefresh if filtersQuery is unchanged", () => {
    (useRetrieveQueryParamsFiltersFromState as any).mockReturnValue("test=1");

    const filters = {
      elements: [
        {
          automaticRequest: true,
          type: ListPageFilterType.Switch,
        },
      ],
    };

    const { rerender } = renderHook(() => useHandleAutomaticFilterRequests(filters, mockOnShouldRefresh, {}));

    // Rerender with the same filters query
    (useRetrieveQueryParamsFiltersFromState as any).mockReturnValue("test=1");
    rerender();

    expect(mockOnShouldRefresh).not.toHaveBeenCalled();
  });

  it("should not call onShouldRefresh if there are no automatic request filters", () => {
    (useRetrieveQueryParamsFiltersFromState as any).mockReturnValue("test=1");

    const filters = {
      elements: [
        {
          automaticRequest: false,
          type: ListPageFilterType.Switch,
        },
      ],
    };

    renderHook(() => useHandleAutomaticFilterRequests(filters, mockOnShouldRefresh, {}));

    expect(mockOnShouldRefresh).not.toHaveBeenCalled();
  });

  describe("SwitchFilter tests", () => {
    it("should detect changes in switch filter with value serialization type", () => {
      (useRetrieveQueryParamsFiltersFromState as any).mockReturnValue("");

      const switchFilter = new ListPageSwitchFilter({
        name: "Test Switch",
        queryParam: "switch",
        automaticRequest: true,
        querySerializationType: "value",
        options: [
          {
            name: "REPO_TYPE",
            labelText: "Repository Type",
            value: "ARGUS",
          },
        ],
      });

      const filters = {
        elements: [switchFilter],
      };

      const { rerender } = renderHook(() => useHandleAutomaticFilterRequests(filters, mockOnShouldRefresh, {}));

      // Change the filter query to include the switch value
      (useRetrieveQueryParamsFiltersFromState as any).mockReturnValue("(REPO_TYPE eq 'ARGUS')");
      rerender();

      expect(mockOnShouldRefresh).toHaveBeenCalled();
    });

    it("should detect changes in switch filter with boolean serialization type", () => {
      (useRetrieveQueryParamsFiltersFromState as any).mockReturnValue("");

      const switchFilter = new ListPageSwitchFilter({
        name: "Test Switch",
        queryParam: "enableFeature",
        automaticRequest: true,
        querySerializationType: "boolean",
        options: [
          {
            name: "enableFeature",
            labelText: "Enable Feature",
          },
        ],
      });

      const filters = {
        elements: [switchFilter],
      };

      const { rerender } = renderHook(() => useHandleAutomaticFilterRequests(filters, mockOnShouldRefresh, {}));

      // Change the filter query to include the switch value
      (useRetrieveQueryParamsFiltersFromState as any).mockReturnValue("(enableFeature eq 'true')");
      rerender();

      expect(mockOnShouldRefresh).toHaveBeenCalled();
    });

    it("should detect changes in switch filter with complex query changes and reversion to empty", () => {
      (useRetrieveQueryParamsFiltersFromState as any).mockReturnValue("");

      const switchFilter = new ListPageSwitchFilter({
        name: "Test Switch",
        queryParam: "switch",
        automaticRequest: true,
        querySerializationType: "value",
        options: [
          {
            name: "REPO_TYPE",
            labelText: "Repository Type",
            value: "ARGUS",
          },
        ],
      });

      const filters = {
        elements: [switchFilter],
      };

      const { rerender } = renderHook(() => useHandleAutomaticFilterRequests(filters, mockOnShouldRefresh, {}));

      // Change the filter query to a complex query with multiple conditions
      (useRetrieveQueryParamsFiltersFromState as any).mockReturnValue(
        "(REPO_TYPE eq 'ARGUS') and (status eq 'PUBLISHED') and (commentEngagement eq 'unanswered' or commentEngagement eq 'answered' or commentEngagement eq 'none')",
      );
      rerender();

      expect(mockOnShouldRefresh).toHaveBeenCalled();
      mockOnShouldRefresh.mockReset();

      // Change back to empty string
      (useRetrieveQueryParamsFiltersFromState as any).mockReturnValue("");
      rerender();

      expect(mockOnShouldRefresh).toHaveBeenCalled();
    });
  });

  describe("CheckboxFilter tests", () => {
    it("should detect changes in checkbox filter with boolean serialization type", () => {
      (useRetrieveQueryParamsFiltersFromState as any).mockReturnValue("");

      const checkboxFilter = new ListPageCheckboxFilter({
        name: "Platforms",
        queryParam: "platforms",
        automaticRequest: true,
        querySerializationType: "boolean",
        options: [
          {
            name: "virtualPublishOnFacebook",
            labelText: "Facebook",
          },
          {
            name: "virtualPublishOnInstagram",
            labelText: "Instagram",
          },
        ],
      });

      const filters = {
        elements: [checkboxFilter],
      };

      const { rerender } = renderHook(() => useHandleAutomaticFilterRequests(filters, mockOnShouldRefresh, {}));

      // Change the filter query to include a checkbox option
      (useRetrieveQueryParamsFiltersFromState as any).mockReturnValue("(virtualPublishOnFacebook eq '1')");
      rerender();

      expect(mockOnShouldRefresh).toHaveBeenCalled();
    });

    it("should detect changes in checkbox filter with individual serialization type", () => {
      (useRetrieveQueryParamsFiltersFromState as any).mockReturnValue("");

      const checkboxFilter = new ListPageCheckboxFilter({
        name: "Status",
        queryParam: "status",
        automaticRequest: true,
        querySerializationType: "individual",
        options: [
          {
            name: "PUBLISHED",
            labelText: "Published",
          },
          {
            name: "DRAFT",
            labelText: "Draft",
          },
        ],
      });

      const filters = {
        elements: [checkboxFilter],
      };

      const { rerender } = renderHook(() => useHandleAutomaticFilterRequests(filters, mockOnShouldRefresh, {}));

      // Change the filter query to include a status
      (useRetrieveQueryParamsFiltersFromState as any).mockReturnValue("(status eq 'PUBLISHED')");
      rerender();

      expect(mockOnShouldRefresh).toHaveBeenCalled();
    });
  });

  describe("RadioFilter tests", () => {
    it("should detect changes in radio filter value", () => {
      (useRetrieveQueryParamsFiltersFromState as any).mockReturnValue("");

      const radioFilter = new ListPageRadioFilter({
        name: "Comments reply status",
        queryParam: "commentEngagement",
        automaticRequest: true,
        defaultValue: "unanswered|answered|none",
        options: [
          {
            name: "unanswered",
            labelText: "Awaiting reply",
            value: "unanswered",
          },
          {
            name: "answered",
            labelText: "Replied to",
            value: "answered",
          },
          {
            name: "unanswered|answered|none",
            labelText: "All",
            value: "unanswered|answered|none",
          },
        ],
      });

      const filters = {
        elements: [radioFilter],
      };

      const { rerender } = renderHook(() => useHandleAutomaticFilterRequests(filters, mockOnShouldRefresh, {}));

      // Change the filter query to include a specific radio option
      (useRetrieveQueryParamsFiltersFromState as any).mockReturnValue("(commentEngagement eq 'unanswered')");
      rerender();

      expect(mockOnShouldRefresh).toHaveBeenCalled();
    });

    it("should detect changes between OR conditions in radio filters", () => {
      (useRetrieveQueryParamsFiltersFromState as any).mockReturnValue(
        "(commentEngagement eq 'unanswered' or commentEngagement eq 'answered')",
      );

      const radioFilter = new ListPageRadioFilter({
        name: "Comments reply status",
        queryParam: "commentEngagement",
        automaticRequest: true,
        options: [
          {
            name: "unanswered",
            labelText: "Awaiting reply",
            value: "unanswered",
          },
        ],
      });

      const filters = {
        elements: [radioFilter],
      };

      const { rerender } = renderHook(() => useHandleAutomaticFilterRequests(filters, mockOnShouldRefresh, {}));

      // Change to a single option
      (useRetrieveQueryParamsFiltersFromState as any).mockReturnValue("(commentEngagement eq 'answered')");
      rerender();

      expect(mockOnShouldRefresh).toHaveBeenCalled();
    });
  });

  describe("DateRange and Range filter tests", () => {
    it("should detect changes in date range filter values", () => {
      (useRetrieveQueryParamsFiltersFromState as any).mockReturnValue("");

      const dateRangeFilter = new ListPageDateRangeFilter({
        queryParam: "created",
        automaticRequest: true,
      });

      const filters = {
        elements: [dateRangeFilter],
      };

      const { rerender } = renderHook(() => useHandleAutomaticFilterRequests(filters, mockOnShouldRefresh, {}));

      // Change the filter query to include a date range
      (useRetrieveQueryParamsFiltersFromState as any).mockReturnValue("created ge '2023-01-01'");
      rerender();

      expect(mockOnShouldRefresh).toHaveBeenCalled();
    });

    it("should detect changes in range filter values when both bounds change", () => {
      (useRetrieveQueryParamsFiltersFromState as any).mockReturnValue(
        "(created ge '2023-01-01' and created le '2023-01-31')",
      );

      const dateRangeFilter = new ListPageDateRangeFilter({
        queryParam: "created",
        automaticRequest: true,
      });

      const filters = {
        elements: [dateRangeFilter],
      };

      const { rerender } = renderHook(() => useHandleAutomaticFilterRequests(filters, mockOnShouldRefresh, {}));

      // Change both bounds in the date range
      (useRetrieveQueryParamsFiltersFromState as any).mockReturnValue(
        "(created ge '2023-02-01' and created le '2023-02-28')",
      );
      rerender();

      expect(mockOnShouldRefresh).toHaveBeenCalled();
    });
  });

  // describe("Selector filter tests", () => {
  //   it("should detect changes in selector filter value", () => {
  //     (useRetrieveQueryParamsFiltersFromState as any).mockReturnValue("");
  //
  //     const selectorFilter = new ListPageSelectorFilter({
  //       name: "Category",
  //       queryParam: "category",
  //       automaticRequest: true,
  //       options: [
  //         {
  //           name: "news",
  //           labelText: "News",
  //         },
  //         {
  //           name: "blog",
  //           labelText: "Blog",
  //         },
  //       ],
  //     });
  //
  //     const filters = {
  //       elements: [selectorFilter],
  //     };
  //
  //     const { rerender } = renderHook(() => useHandleAutomaticFilterRequests(filters, mockOnShouldRefresh));
  //
  //     // Change the filter query to include a selector value
  //     (useRetrieveQueryParamsFiltersFromState as any).mockReturnValue("category eq 'news'");
  //     rerender();
  //
  //     expect(mockOnShouldRefresh).toHaveBeenCalled();
  //   });
  //
  //   it("should detect changes between different selector values", () => {
  //     (useRetrieveQueryParamsFiltersFromState as any).mockReturnValue("category eq 'news'");
  //
  //     const selectorFilter = new ListPageSelectorFilter({
  //       name: "Category",
  //       queryParam: "category",
  //       automaticRequest: true,
  //       options: [
  //         {
  //           name: "news",
  //           labelText: "News",
  //         },
  //         {
  //           name: "blog",
  //           labelText: "Blog",
  //         },
  //       ],
  //     });
  //
  //     const filters = {
  //       elements: [selectorFilter],
  //     };
  //
  //     const { rerender } = renderHook(() => useHandleAutomaticFilterRequests(filters, mockOnShouldRefresh));
  //
  //     // Change to a different selector value
  //     (useRetrieveQueryParamsFiltersFromState as any).mockReturnValue("category eq 'blog'");
  //     rerender();
  //
  //     expect(mockOnShouldRefresh).toHaveBeenCalled();
  //   });
  // });

  // it("should handle multiple filter types concurrently", () => {
  //   (useRetrieveQueryParamsFiltersFromState as any).mockReturnValue("(status eq 'PUBLISHED') and (category eq 'news')");
  //
  //   const filters = {
  //     elements: [
  //       new ListPageCheckboxFilter({
  //         name: "Status",
  //         queryParam: "status",
  //         automaticRequest: true,
  //         querySerializationType: "individual",
  //         options: [
  //           {
  //             name: "PUBLISHED",
  //             labelText: "Published",
  //           },
  //         ],
  //       }),
  //       new ListPageSelectorFilter({
  //         name: "Category",
  //         queryParam: "category",
  //         automaticRequest: false, // This one should not trigger refresh
  //         options: [
  //           {
  //             name: "news",
  //             labelText: "News",
  //           },
  //         ],
  //       }),
  //     ],
  //   };
  //
  //   const { rerender } = renderHook(() => useHandleAutomaticFilterRequests(filters, mockOnShouldRefresh));
  //
  //   // Only change the non-automatic filter
  //   (useRetrieveQueryParamsFiltersFromState as any).mockReturnValue("(status eq 'PUBLISHED') and (category eq 'blog')");
  //   rerender();
  //
  //   // Should not refresh because only the non-automatic filter changed
  //   expect(mockOnShouldRefresh).not.toHaveBeenCalled();
  //
  //   // Now change the automatic filter
  //   (useRetrieveQueryParamsFiltersFromState as any).mockReturnValue("(status eq 'DRAFT') and (category eq 'blog')");
  //   rerender();
  //
  //   // Should refresh because the automatic filter changed
  //   expect(mockOnShouldRefresh).toHaveBeenCalled();
  // });
});
