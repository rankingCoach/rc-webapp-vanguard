
import React from "react";
import { describe, test } from "vitest";
import {
  makeListPageTestStore,
  renderWithListStore as render,
  withListPageRedux,
} from "@test-utils/list-page-redux-container";

import { ListPageCheckboxGroup as ListPageCheckboxGroupView } from "./ListPageCheckboxGroup";

const ListPageCheckboxGroup = withListPageRedux(ListPageCheckboxGroupView as any) as any;
import { ListPageCheckboxFilter } from "@common/ListPage/ListPageFilters/ListPageCheckboxFilter";

describe("ListPageCheckboxGroup component tests", () => {

  test("should render", async () => {
    const { store, slice, reducer } = makeListPageTestStore();
    const filter = new ListPageCheckboxFilter<string>({ name: "Status", queryParam: "status", options: [] });
    const props = { filter, reducer, slice } as any;
    render(<ListPageCheckboxGroup {...props}/>, {}, store);
  });
});

