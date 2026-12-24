import { expectClassicPaint, withoutStorybookTheme } from "@test-utils/storybook-preset-styles";
import type { ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { expect, fn, userEvent, within } from "storybook/test";
import { afterMeta, dayOne, labels, withoutFirst } from "./_TopTasks.fixtures";
import { TopTasks } from "./TopTasks";

export default {
  title: "Vanguard/Common/TopTasks",
  component: TopTasks,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof TopTasks>;

type Story = StoryObj<typeof TopTasks>;

const designLanguage = (look: "" | "default", hostless = false) => () => {
  const previous = document.body.getAttribute("data-design-language");
  const theme = [...document.styleSheets].find((sheet) =>
    sheet.ownerNode instanceof HTMLStyleElement &&
    sheet.ownerNode.dataset.viteDevId?.endsWith("/.storybook/theming.css"),
  );
  if (hostless && !theme) throw new Error("Missing Storybook host theme");
  const restoreTheme = hostless ? withoutStorybookTheme() : undefined;
  document.body.setAttribute("data-design-language", look);
  return () => {
    restoreTheme?.();
    if (previous === null) document.body.removeAttribute("data-design-language");
    else document.body.setAttribute("data-design-language", previous);
  };
};

const Surface = (props: { children: ReactNode }) => (
  <div
    style={{
      width: "100%",
      background: "var(--fn-bg-var, var(--vgk-role-surface-variant, Canvas))",
      padding: "40px 20px",
      minHeight: "100vh",
      boxSizing: "border-box",
    }}
  >
    {props.children}
  </div>
);

export const DayOne: Story = {
  args: { labels, tasks: dayOne, onAction: fn(), onNotNow: fn() },
  render: (args) => (
    <Surface>
      <TopTasks {...args} />
    </Surface>
  ),
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Recommends")).toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Connect Facebook & Instagram" }));
    await expect(args.onAction).toHaveBeenCalledWith(expect.objectContaining({ id: "T10" }));
  },
};

const classicRow = (dark: boolean): Story => ({
  ...DayOne,
  ...(dark && { globals: { theme: "dark" } }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const recommended = canvas.getByRole("button", { name: "Connect Facebook & Instagram" });
    await expect(getComputedStyle(recommended).backgroundColor).toBe("rgb(255, 184, 0)");
    const whiteCard = within(canvas.getByTestId("ado-top-tasks-card-T02"));
    const mainAction = whiteCard.getByRole("button", { name: "Connect Google" });
    await expect(mainAction.className).toMatch(/button-primary/);
    await expect(mainAction.getBoundingClientRect().height).toBe(40);
    // The link colour stays readable on the dark card.
    await expect(getComputedStyle(whiteCard.getByText("Not now")).color).toBe(
      dark ? "rgb(109, 179, 255)" : "rgb(0, 98, 255)",
    );
    // The light band of the main button never stops moving: hold it for the comparison.
    for (const animation of canvasElement.getAnimations({ subtree: true })) {
      animation.pause();
      animation.currentTime = 0;
    }
    await expectClassicPaint(canvas.getByTestId("ado-top-tasks"), "task cards");
  },
});

/** The first card's main button is the yellow accent, a white card's the primary one. */
export const Classic: Story = classicRow(false);
export const Dark: Story = classicRow(true);

/** Long labels stay inside the card on a phone. */
export const LongLabels: Story = {
  ...DayOne,
  args: {
    labels: { ...labels, recommends: "Empfehlung von Ado", notNow: "Später erinnern" },
    tasks: dayOne.map((task) => ({
      ...task,
      title: "Unternehmensprofil mit Google-Unternehmensprofil verknüpfen",
      source: "Aus deinem Google-Eintrag",
      action: { kind: "connect", label: "Unternehmensprofil jetzt verknüpfen" },
    })),
    onAction: fn(),
    onNotNow: fn(),
  },
  render: (args) => (
    <div style={{ width: 328 }}>
      <TopTasks {...args} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    for (const card of within(canvasElement).getAllByRole("listitem")) {
      await expect(card.scrollWidth).toBeLessThanOrEqual(card.clientWidth);
    }
  },
};

export const AfterFacebookAndInstagram: Story = {
  ...DayOne,
  args: { labels, tasks: afterMeta, onAction: fn(), onNotNow: fn() },
  play: undefined,
};

export const WithSources: Story = {
  ...DayOne,
  args: {
    labels,
    tasks: dayOne.map((task, index) => ({
      ...task,
      source: ["From the news", "From your Google listing", "From your competitors"][index],
    })),
    onAction: fn(),
    onNotNow: fn(),
  },
  play: undefined,
};

export const NotNow: Story = {
  ...DayOne,
  args: { labels, tasks: withoutFirst, onAction: fn(), onNotNow: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getAllByRole("button", { name: "Not now" })[0]);
    await expect(args.onNotNow).toHaveBeenCalledWith(expect.objectContaining({ id: "T02" }));
  },
};


const hostless = (theme: "light" | "dark"): Story => ({
  ...DayOne,
  globals: { theme },
  beforeEach: designLanguage("default", true),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const regular = getComputedStyle(canvas.getByTestId("ado-top-tasks-card-T02"));
    const recommended = getComputedStyle(canvas.getByTestId("ado-top-tasks-card-T10"));
    await expect(getComputedStyle(document.body).getPropertyValue("--fn-bg-surface")).toBe("");
    await expect(regular.backgroundColor).toBe(theme === "dark" ? "oklch(0.205 0 0)" : "oklch(1 0 0)");
    await expect(recommended.backgroundImage).toContain("linear-gradient");
    await expect(recommended.color).toBe("rgb(255, 255, 255)");
  },
});

export const HostlessLight = hostless("light");
export const HostlessDark = hostless("dark");


export const ClassicUnlocksDirectChannel: Story = {
  ...DayOne,
  globals: { theme: "light" },
  beforeEach: () => {
    const old = document.body.getAttribute("data-design-language");
    document.body.removeAttribute("data-design-language");
    const restoreTheme = withoutStorybookTheme();
    return () => {
      restoreTheme();
      if (old !== null) document.body.setAttribute("data-design-language", old);
    };
  },
  render: (args) => (
    <Surface>
      <style>{`:root { --fn-fg: #263349; --fn-fg-light: #506586; --agent-face-feature: white; --agent-face-feature-rgb: 255, 255, 255; --theme-typeface: 'Inter', sans-serif; } body { font-family: var(--theme-typeface); }`}</style>
      <TopTasks {...args} />
    </Surface>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    for (const [id, ink] of [["T10", "rgba(255, 255, 255, 0.8)"], ["T02", "rgb(38, 51, 73)"]]) {
      const unlocks = within(canvas.getByTestId(`ado-top-tasks-card-${id}`)).getByText(/^Unlocks:/);
      await expect(getComputedStyle(unlocks).color).toBe(ink);
    }
  },
};
