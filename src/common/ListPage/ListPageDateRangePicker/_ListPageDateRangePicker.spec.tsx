
import React from "react";
import { describe, test } from "vitest";
import {
  makeListPageTestStore,
  renderWithListStore as render,
  withListPageRedux,
} from "@test-utils/list-page-redux-container";

import { ListPageDateRangePicker as ListPageDateRangePickerView } from "./ListPageDateRangePicker";

const ListPageDateRangePicker = withListPageRedux(ListPageDateRangePickerView as any) as any;

describe("ListPageDateRangePicker component tests", () => {

  test("should render", async () => {
    const { store, slice, reducer } = makeListPageTestStore();
    render(<ListPageDateRangePicker {...({ reducer, slice } as any)} />, {}, store);
  });
});

