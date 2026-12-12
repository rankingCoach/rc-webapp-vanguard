import { StatisticsBoardItem, StatisticsBoardItemProps } from "./StatisticsBoardItem";
import React from "react";
import { expect, waitFor, within } from "storybook/test";
import styles from "./StatisticsBoardItem.module.scss";
import { disableControls, SbDecorator, SbJumpPageBackground } from "@test-utils/get-storybook-decorator";
import { IconNames } from "@vanguard/Icon/IconNames";

export default {
  ...SbDecorator({
  title: "BuildingBlocks/StatisticsBoard/StatisticsBoardItem",
  component: StatisticsBoardItem,
  extra: {
    argTypes: {
      ...disableControls,
    },
  },
}),
};

export const StatisticsBoardItemStory = (props: StatisticsBoardItemProps) => {
  return (
    <SbJumpPageBackground>
      <div style={{ width: "300px" }}>
        <StatisticsBoardItem
          iconName={IconNames.bank}
          total={10}
          title={"Hello World"}
          description={"This is a description"}
          linkText={"See more"}
          cardOnClick={"www.google.com"}
          ctaText={"Say Hello"}
          ctaOnClick={() => {
            alert("Hello!");
          }}
        />
      </div>
    </SbJumpPageBackground>
  );
};

export const StatisticsBoardItemEmptyStory = (props: StatisticsBoardItemProps) => {
  return (
    <SbJumpPageBackground>
      <div style={{ width: "300px" }}>
        <StatisticsBoardItem
          iconName={IconNames.mail}
          empty={true}
          title={"Hello World"}
          description={"This is a description"}
          cardOnClick={"www.google.com"}
          ctaText={"Say Hello"}
          ctaOnClick={() => {
            alert("Hello!");
          }}
        />
      </div>
    </SbJumpPageBackground>
  );
};

const palette = {
  "--n000-rgb": "225, 230, 235",
  "--n200": "rgb(100, 110, 120)",
  "--fn-bg": "rgb(25, 30, 35)",
  "--fn-bg-surface": "rgb(45, 50, 55)",
  "--fn-brd-gl": "rgb(65, 70, 75)",
};

const PaintFixture = ({ scheme }: { scheme: "light" | "dark" }) => (
  <div style={{ ...palette, colorScheme: scheme, display: "grid", gap: 16 } as React.CSSProperties}>
    <StatisticsBoardItem testId="filled" title="Filled" description="Ready" ctaText="Create" />
    <StatisticsBoardItem testId="empty" title="Empty" description="Ready" empty />
  </div>
);

export const ClassicPaint = {
  render: () => <PaintFixture scheme="light" />,
  beforeEach: () => {
    const current = document.body.getAttribute("data-design-language");
    document.body.removeAttribute("data-design-language");
    return () => {
      if (current !== null) document.body.setAttribute("data-design-language", current);
    };
  },
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const { userEvent } = await import("vitest/browser");
    const canvas = within(canvasElement);
    const card = canvas.getByTestId("filled").querySelector(`.${styles.card}`)!;
    const empty = canvas.getByTestId("empty").querySelector(`.${styles.card}`)!;
    await expect(getComputedStyle(empty).backgroundColor).toBe("rgba(225, 230, 235, 0.5)");
    await expect(getComputedStyle(canvas.getByRole("button", { name: "Create" })).backgroundColor).toBe("rgb(25, 30, 35)");
    await userEvent.hover(card);
    await waitFor(() => {
      expect(getComputedStyle(card).backgroundColor).toBe("rgb(225, 230, 235)");
      expect(getComputedStyle(card).borderTopColor).toBe("rgb(100, 110, 120)");
    });
  },
};

export const DarkPaint = {
  render: () => <PaintFixture scheme="dark" />,
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const { userEvent } = await import("vitest/browser");
    const canvas = within(canvasElement);
    const card = canvas.getByTestId("filled").querySelector(`.${styles.card}`)!;
    await expect(getComputedStyle(canvas.getByRole("button", { name: "Create" })).backgroundColor).toBe("rgb(45, 50, 55)");
    await userEvent.hover(card);
    await waitFor(() => {
      expect(getComputedStyle(card).borderTopColor).toBe("rgb(65, 70, 75)");
    });
  },
};
