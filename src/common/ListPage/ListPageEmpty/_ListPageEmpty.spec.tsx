
import React from "react";
import {  waitFor } from "@testing-library/react";
import { render, appScreen } from "@test-utils/test-utils";

import { ListPageEmpty } from "./ListPageEmpty";

describe("ListPageEmpty component tests", () => {

  test("should render", async () => {
    const props = {} as any;
    render(<ListPageEmpty {...props} />);
  });
});

