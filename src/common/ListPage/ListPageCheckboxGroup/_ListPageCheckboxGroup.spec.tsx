
import React from "react";
import {  waitFor } from "@testing-library/react";
import { render, appScreen } from "@test-utils/test-utils";

import { ListPageCheckboxGroup } from "./ListPageCheckboxGroup";
import { makeListPageTestStore } from "../list-page.test-store";
import { ListPageCheckboxFilter } from "@common/ListPage/ListPageFilters/ListPageCheckboxFilter";

describe("ListPageCheckboxGroup component tests", () => {

  test("should render", async () => {
    const { store, slice, reducer } = makeListPageTestStore();
    const filter = new ListPageCheckboxFilter<string>({ name: "Status", queryParam: "status", options: [] });
    const props = { filter, reducer, slice } as any;
    render(<ListPageCheckboxGroup {...props}/>, {}, store);
  });
});

