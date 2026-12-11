
import React from "react";
import {  waitFor } from "@testing-library/react";
import { render, appScreen } from "@test-utils/test-utils";

import { ListPageDateRangePicker } from "./ListPageDateRangePicker";
import { makeListPageTestStore } from "../list-page.test-store";

describe("ListPageDateRangePicker component tests", () => {

  test("should render", async () => {
    const { store, slice, reducer } = makeListPageTestStore();
    render(<ListPageDateRangePicker {...({ reducer, slice } as any)} />, {}, store);
  });
});

