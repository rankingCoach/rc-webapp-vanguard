import { expectClassicPaint } from "@test-utils/storybook-preset-styles";
import type { Meta, StoryObj } from "@storybook/react";
import { expect, waitFor, within } from "storybook/test";

import { ReputationYouVsCompetitors } from "./ReputationYouVsCompetitors";

interface FixtureProps {
  city?: string;
  ownRanking: number;
  topCompetitorRanking?: number;
  topCompetitorName?: string;
  reviewSources: string[];
  isLoading: boolean;
  ownRating: number;
  bestInClassRating: number;
  useDashboardCard: boolean;
}

const escape = (text: string) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

const Fixture = ({
  city, ownRanking, topCompetitorRanking, topCompetitorName, reviewSources, ...view
}: FixtureProps) => {
  const hasCity = Boolean(city?.trim()) && city !== "undefined" && city !== "null";
  return (
    <ReputationYouVsCompetitors
      {...view}
      cardTitle="You vs Competitors"
      ownRanking={{
        position: ownRanking,
        text: `You are ranking <span id="rank_badge">${ownRanking}</span>${hasCity && city ? ` in <strong>${escape(city)}</strong>` : ""}.`,
      }}
      competitorRanking={topCompetitorRanking !== undefined ? {
        name: topCompetitorName ?? "",
        position: topCompetitorRanking,
        text: `<span id="rank_badge">${topCompetitorRanking}</span> ranking is <strong>${escape(topCompetitorName ?? "")}</strong>`,
      } : undefined}
      reviewSources={reviewSources.length ? (
        <ul>{reviewSources.map((source) => <li key={source}>{source}</li>)}</ul>
      ) : undefined}
    />
  );
};

const meta = {
  title: "Vanguard/Common/ReputationYouVsCompetitors",
  component: Fixture,
  parameters: { layout: "centered" },
} satisfies Meta<typeof Fixture>;
export default meta;
type Story = StoryObj<typeof meta>;

const expectCardText = (canvas: HTMLElement, text: string) => expect(canvas.textContent).toContain(text);

export const Default: Story = {
  args: {
    city: "New York",
    ownRanking: 2,
    topCompetitorRanking: 1,
    topCompetitorName: "Best Competitor",
    reviewSources: [],
    isLoading: false,
    ownRating: 4.2,
    bestInClassRating: 4.8,
    useDashboardCard: true,
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);

    // Check if the component renders correctly
    await expect(canvas.getByText(/You are ranking/i)).toBeInTheDocument();

    // Check if competitor info is displayed
    if (args.topCompetitorRanking === 1 && args.ownRanking !== 1 && args.topCompetitorName) {
      await expect(canvas.getByText(new RegExp(args.topCompetitorName, "i"))).toBeInTheDocument();
    }
  },
};

export const WithoutDashboardCard: Story = {
  args: {
    ...Default.args,
    useDashboardCard: false,
  },
};

export const FirstRanking: Story = {
  args: {
    ...Default.args,
    ownRanking: 1,
    topCompetitorRanking: 2,
  },
};

export const Loading: Story = {
  args: {
    ...Default.args,
    isLoading: true,
  },
};

export const WithReviewSources: Story = {
  args: {
    ...Default.args,
    reviewSources: ["Google", "Yelp"],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getByText("Google")).toBeVisible());
    await expect(canvas.getByText("Yelp")).toBeVisible();
    await expect(canvas.getByText("Your avg. rating")).toBeInTheDocument();
    await expect(canvas.getByText("Best In Class rating")).toBeInTheDocument();
  },
};

export const WithoutReviewSources: Story = {
  args: { ...Default.args },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Your avg. rating")).toBeInTheDocument();
    await expect(canvas.queryByText("Google")).not.toBeInTheDocument();
  },
};

export const WithZeroRating: Story = {
  args: { ...Default.args, ownRating: 0 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByText("Your avg. rating")).not.toBeInTheDocument();
    await expect(canvas.queryByText("Best In Class rating")).not.toBeInTheDocument();
  },
};

export const TopCompetitorIsFirst: Story = {
  args: { ...Default.args, ownRanking: 2, topCompetitorRanking: 1, topCompetitorName: "Top Competitor" },
  play: async ({ canvasElement }) => {
    await expectCardText(canvasElement, "You are ranking 2 in New York.");
    await expectCardText(canvasElement, "1 ranking is Top Competitor");
  },
};

export const WithManyReviewSources: Story = {
  args: {
    ...Default.args,
    reviewSources: [
      "Google",
      "Facebook",
      "Yelp",
      "Tripadvisor",
      "Trustpilot",
    ],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getByText("Google")).toBeVisible());
    await expect(canvas.getByText("Trustpilot")).toBeVisible();
  },
};

export const NoCompetitorToShow: Story = {
  args: { ...Default.args, ownRanking: 1, topCompetitorRanking: undefined, topCompetitorName: undefined },
  play: async ({ canvasElement }) => {
    await waitFor(() => expectCardText(canvasElement, "You are ranking 1 in New York."));
    await expect(canvasElement.textContent).not.toContain("ranking is");
  },
};

/** A location without a city name: the sentence ends after the rank, never "You are ranking 2 in .". */
export const WithoutCity: Story = {
  args: { ...Default.args, city: undefined },
  play: async ({ canvasElement }) => {
    await waitFor(() => expectCardText(canvasElement, "You are ranking 2."));
    await expect(canvasElement.textContent).not.toContain(" in .");
  },
};

/** The city stringified from a missing value ("undefined") counts as no city. */
export const CityStringifiedFromMissingValue: Story = {
  args: { ...Default.args, city: "undefined" },
  play: async ({ canvasElement }) => {
    await waitFor(() => expectCardText(canvasElement, "You are ranking 2."));
    await expect(canvasElement.textContent).not.toContain("undefined");
  },
};

export const LongCityAndCompetitorName: Story = {
  args: {
    ...Default.args,
    city: "Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch",
    topCompetitorName: "The Very Long Named Family Run Independent Comic Book and Collectibles Shop Ltd",
  },
  play: async ({ canvasElement }) => {
    await waitFor(() => expectCardText(canvasElement, "The Very Long Named Family Run Independent"));
  },
};

/** The stars fill up in 0.8 s. */
const starsAreFull = () => Promise.all(document.getAnimations().map((animation) => animation.finished));

/** The grey and gold badges with their ribbon, the same in Classic and with the empty attribute. */
export const ClassicLook: Story = {
  args: { ...Default.args },
  play: async ({ canvasElement }) => {
    const badge = await waitFor(() => {
      const element = canvasElement.querySelector<HTMLElement>("#rank_badge");
      expect(element).not.toBeNull();
      return element as HTMLElement;
    });
    await expect(getComputedStyle(badge, "::before").display).not.toBe("none");
    await starsAreFull();
    await expectClassicPaint(canvasElement, "the card");
  },
};

export const ClassicLookDark: Story = {
  args: { ...Default.args },
  globals: { theme: "dark" },
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(canvasElement.querySelector("#rank_badge")).not.toBeNull());
    await starsAreFull();
    await expectClassicPaint(canvasElement, "the card in dark mode");
  },
};

export const RankBadgeInk: Story = {
  args: { ...Default.args },
  globals: { theme: "light" },
  beforeEach: () => {
    const previous = document.body.getAttribute("data-design-language");
    document.body.removeAttribute("data-design-language");
    return () => {
      if (previous === null) document.body.removeAttribute("data-design-language");
      else document.body.setAttribute("data-design-language", previous);
    };
  },
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(document.documentElement).toHaveAttribute("data-color-scheme", "light"));
    const badge = canvasElement.querySelector<HTMLElement>("#rank_badge")!;
    badge.style.setProperty("--fn-fg", "#263349");
    badge.style.setProperty("--button-primary-text-color", "initial");

    expect(getComputedStyle(badge).color).toBe("rgb(38, 51, 73)");

    document.body.setAttribute("data-design-language", "");
    expect(getComputedStyle(badge).color).toBe("rgb(38, 51, 73)");

    document.body.setAttribute("data-design-language", "default");
    expect(getComputedStyle(badge).color).toBe("oklch(0.985 0 0)");

    badge.style.setProperty("--button-primary-text-color", "rebeccapurple");
    expect(getComputedStyle(badge).color).toBe("rgb(102, 51, 153)");
  },
};
