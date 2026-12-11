import React from "react";
import { describe, test } from "vitest";
import {
  makeListPageTestStore,
  renderWithListStore as render,
  withListPageRedux,
} from "@test-utils/list-page-redux-container";

import { ListPage as ListPageView } from "./ListPage";

const ListPage = withListPageRedux(ListPageView as any) as any;

describe("ListPage component tests", () => {
  test("should render", async () => {
    const { store, slice, reducer } = makeListPageTestStore();
    const props = {
      reducer,
      slice,
      Card: () => null,
      items: [],
      dataLength: 0,
      hasMore: false,
      refreshFunction: () => undefined,
      nextFunction: () => undefined,
    } as any;
    render(<ListPage {...props} />, {}, store);
  });
});
