import React from "react";
import { waitFor } from "@testing-library/react";
import { render, appScreen } from "@test-utils/test-utils";

import { ListPageHeader } from "./ListPageHeader";

describe("ListPageHeader component tests", () => {
  test("should render", async () => {
    const props = {} as any;
    render(
      <ListPageHeader
        subTitle={""}
        testId={""}
        title={""}
        Card={(<div></div>) as any}
        dataLength={0}
        {...props}
      />,
    );
  });
});
