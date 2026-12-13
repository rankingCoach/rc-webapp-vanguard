import { expectActionContrast, expectActionFocusShadow } from '@test-utils/storybook-action-contrast';
import { StatisticsBoardItem, StatisticsBoardItemProps } from "./StatisticsBoardItem";
import React from "react";
import { expect, waitFor, within } from "storybook/test";
import styles from "./StatisticsBoardItem.module.scss";
import { disableControls, SbDecorator, SbJumpPageBackground } from "@test-utils/get-storybook-decorator";
import { IconNames } from "@vanguard/Icon/IconNames";
import { readPresetStyles, withoutStorybookTheme } from "@test-utils/storybook-preset-styles";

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

export const HostlessPaint = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div style={{ display: "grid", gap: 16 }}>
      <StatisticsBoardItem testId="filled" title="Filled" description="Ready" ctaText="Create" />
      <StatisticsBoardItem testId="empty" title="Empty" description="Ready" empty />
    </div>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const { userEvent } = await import("vitest/browser");
    const canvas = within(canvasElement);
    const card = canvas.getByTestId("filled").querySelector<HTMLElement>(`.${styles.card}`)!;
    const empty = canvas.getByTestId("empty").querySelector<HTMLElement>(`.${styles.card}`)!;
    const cta = canvas.getByRole("button", { name: "Create" });
    card.style.transition = "none";
    empty.style.transition = "none";
    cta.style.transition = "none";
    const rest = readPresetStyles(() => [getComputedStyle(cta).backgroundColor, getComputedStyle(empty).backgroundColor]);
    expect.soft(rest.defaultLookLight[0]).toBe("rgba(0, 0, 0, 0)");
    expect.soft(rest.defaultLookDark[0]).toBe("rgba(0, 0, 0, 0)");
    expect.soft(rest.defaultLookLight[1]).toMatch(/\/ 0\.5\)$/);
    expect.soft(rest.defaultLookDark[1]).toMatch(/\/ 0\.5\)$/);

    await userEvent.hover(card);
    const hovered = readPresetStyles(() => {
      const css = getComputedStyle(card);
      return [css.backgroundColor, css.borderTopColor];
    });
    expect.soft(hovered.defaultLookLight).toEqual(["oklch(1 0 0)", "oklch(0.922 0 0)"]);
    expect(hovered.defaultLookDark).toEqual(["oklch(0.205 0 0)", "oklch(1 0 0 / 0.1)"]);
  },
};

export const InteractionContrast = {
  beforeEach: withoutStorybookTheme,
  render: () => <StatisticsBoardItem title="Filled" description="Ready" ctaText="Create" ctaOnClick={() => {}} />,
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const button = within(canvasElement).getByRole('button', { name: 'Create' });
    await expectActionContrast(canvasElement, button, within(button).getByText('Create'));
  },
};

export const OppositeSurfaceContrast = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div data-testid="local-surface">
      <StatisticsBoardItem title="Filled" description="Ready" ctaText="Create" ctaOnClick={() => {}} />
    </div>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const surface = within(canvasElement).getByTestId('local-surface');
    const button = within(surface).getByRole('button', { name: 'Create' });
    await expectActionContrast(surface, button, within(button).getByText('Create'), { localSurface: 'opposite' });
  },
};

export const NearThresholdContrast = {
  ...OppositeSurfaceContrast,
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const surface = within(canvasElement).getByTestId('local-surface');
    const button = within(surface).getByRole('button', { name: 'Create' });
    await expectActionContrast(surface, button, within(button).getByText('Create'), { localSurface: 'nearThreshold' });
  },
};

export const HostFocusShadow = {
  ...OppositeSurfaceContrast,
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const surface = within(canvasElement).getByTestId('local-surface');
    const button = within(surface).getByRole('button', { name: 'Create' });
    await expectActionFocusShadow(surface, button);
  },
};
