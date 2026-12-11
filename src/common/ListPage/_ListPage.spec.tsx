import React from "react";
import { waitFor } from "@testing-library/react";
import { render, appScreen } from "@test-utils/test-utils";

import { ListPage } from "./ListPage";
import { makeListPageTestStore } from "./list-page.test-store";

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
