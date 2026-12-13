import { withoutStorybookTheme } from "@test-utils/storybook-preset-styles";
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
  const wasDisabled = theme?.disabled ?? false;
  if (hostless && !theme) throw new Error("Missing Storybook host theme");
  if (hostless && theme) theme.disabled = true;
  document.body.setAttribute("data-design-language", look);
  return () => {
    if (theme) theme.disabled = wasDisabled;
    if (previous === null) document.body.removeAttribute("data-design-language");
    else document.body.setAttribute("data-design-language", previous);
  };
};

const Surface = (props: { children: ReactNode }) => (
  <div
    style={{
      width: "100%",
      background: "var(--fn-bg-var, var(--dl-surface-variant, Canvas))",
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

/** GST-20 offer cards: compact radius 16, the white cards' petrol main action and quiet "Not now", 40px buttons. */
export const DayOneDesignLanguage: Story = {
  ...DayOne,
  beforeEach: designLanguage(""),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const whiteCard = canvas.getByTestId("ado-top-tasks-card-T02");
    await expect(getComputedStyle(whiteCard).borderRadius).toBe("16px");
    const mainAction = within(whiteCard).getByRole("button", { name: "Connect Google" });
    await expect(mainAction.className).toMatch(/button-primary/);
    await expect(mainAction.getBoundingClientRect().height).toBe(40);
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
      <style>{`:root { --fn-fg: #263349; --fn-fg-light: #506586; --ado-face-feature: white; --ado-face-feature-rgb: 255, 255, 255; --theme-typeface: 'Inter', sans-serif; } body { font-family: var(--theme-typeface); }`}</style>
      <TopTasks {...args} />
    </Surface>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const paint = (node: HTMLElement) => {
      const css = getComputedStyle(node);
      const { width, height } = node.getBoundingClientRect();
      return { ink: css.color, font: css.font, width, height };
    };
    for (const [id, ink] of [["T10", "rgb(255, 255, 255)"], ["T02", "rgb(38, 51, 73)"]]) {
      const card = canvas.getByTestId(`ado-top-tasks-card-${id}`);
      const unlocks = within(card).getByText(/^Unlocks:/);
      const current = paint(unlocks);
      const baseline = unlocks.cloneNode(true) as HTMLElement;
      // The rc <Text color="inherit"> writes its color inline.
      baseline.style.color = "inherit";
      unlocks.replaceWith(baseline);
      try {
        expect(paint(baseline).ink).toBe(ink);
        expect(current).toEqual(paint(baseline));
      } finally {
        baseline.replaceWith(unlocks);
      }
    }
  },
};
