
import React from "react";
import { render } from "@testing-library/react";
import { describe, test } from "vitest";

import { ListPageEmpty } from "./ListPageEmpty";

describe("ListPageEmpty component tests", () => {

  test("should render", async () => {
    const props = {} as any;
    render(<ListPageEmpty {...props} />);
  });
});

