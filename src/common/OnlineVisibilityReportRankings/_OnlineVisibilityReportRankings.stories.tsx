import { SurfaceCard } from "@common/SurfaceCard/SurfaceCard";
import type { VisibilityRankingKeyword } from "@common/OnlineVisibilityReportRankingsTable/OnlineVisibilityReportRankingsTable";
import type { Meta, StoryObj } from "@storybook/react";
import { page } from "@test-utils/storybook-browser-events";
import { expectClassicPaint } from "@test-utils/storybook-preset-styles";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { OnlineVisibilityReportRankings } from "./OnlineVisibilityReportRankings";

const MAPS_KEYWORDS: VisibilityRankingKeyword[] = [
  { name: "sprinkler installation hillsboro", position: 1, delta: 0 },
  { name: "winterize sprinkler system", position: 2, delta: 98 },
  { name: "landscape drainage", position: 7, delta: -4 },
  { name: "landscape lighting hillsboro", position: 12, delta: 3 },
  { name: "drainage services hillsboro", position: 17, delta: -5 },
  { name: "french drain installation near hillsboro oregon", position: ">100", delta: -37 },
];
const ORGANIC_KEYWORDS: VisibilityRankingKeyword[] = [
  { name: "sprinkler installation hillsboro", position: 1, delta: 5 },
  { name: "landscape drainage", position: 1, delta: 0 },
  { name: "drainage services hillsboro", position: 2, delta: -1 },
  { name: "landscape lighting hillsboro", position: 4, delta: -2 },
  { name: "french drain installation near hillsboro oregon", position: 9, delta: 2 },
  { name: "winterize sprinkler system", position: "–", delta: 0 },
];

type Fixture = {
  mapsKeywords?: VisibilityRankingKeyword[];
  organicKeywords?: VisibilityRankingKeyword[];
  rankingLocations?: string[];
  keywordsDisplayed?: number;
  hasUpgrades?: boolean;
  hasRankingsFeature?: boolean;
  hasDomain?: boolean;
  isLoading?: boolean;
};

const createRankingsFixture = ({
  mapsKeywords = MAPS_KEYWORDS, organicKeywords = ORGANIC_KEYWORDS, rankingLocations = ["Hillsboro, OR"],
  keywordsDisplayed = 5, hasUpgrades = false, hasRankingsFeature = true, hasDomain = true, isLoading = false,
}: Fixture = {}) => {
  const top = (keywords: VisibilityRankingKeyword[]) => keywords.slice(0, 5).map((keyword, index) =>
    index < keywordsDisplayed ? keyword : { ...keyword, isBlurred: true, isHidden: !hasUpgrades });
  return {
    title: "Top rankings",
    keywordLabel: "Keyword",
    positionLabel: "Position",
    emptyLabel: "No rankings available",
    maps: { label: "Google Maps", keywords: top(mapsKeywords) },
    organic: { label: "Google Organic Search", keywords: top(organicKeywords) },
    locationName: rankingLocations[0],
    locationSelector: rankingLocations.length > 1 ? <select aria-label="Ranking location">{rankingLocations.map((location) => <option key={location}>{location}</option>)}</select> : undefined,
    unavailable: !hasRankingsFeature,
    missingWebsite: !hasDomain && !isLoading ? <button type="button">Add website</button> : undefined,
    isLoading,
  };
};

const meta = {
  title: "Vanguard/Common/OnlineVisibilityReportRankings",
  component: OnlineVisibilityReportRankings,
  args: createRankingsFixture(),
} satisfies Meta<typeof OnlineVisibilityReportRankings>;
export default meta;
type Story = StoryObj<typeof meta>;

const RankingsCardStory = ({
  fixture, maxWidth = 560, withoutCard = false, ...props
}: {
  fixture: ReturnType<typeof createRankingsFixture>;
  maxWidth?: number;
  withoutCard?: boolean;
  layout?: "columns" | "tabs";
  hideHeader?: boolean;
}) => {
  const rankings = <OnlineVisibilityReportRankings {...fixture} {...props} />;
  return (
    <div style={{ background: "var(--body-background, var(--fn-bg, var(--vgk-role-background, Canvas)))", padding: 24, maxWidth, width: "100%", boxSizing: "border-box" }}>
      {withoutCard ? rankings : <SurfaceCard padded>{rankings}</SurfaceCard>}
    </div>
  );
};

/*
 * Tabs layout — the Presence dashboard card
 */

const tabsLoadedFixture = createRankingsFixture();

// Google Maps tab first: its own top 5, sorted by Maps position.
export const TabsLoaded: Story = {
  render: () => <RankingsCardStory fixture={tabsLoadedFixture} layout={"tabs"} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByText("winterize sprinkler system")).toBeInTheDocument();
    await expect(canvas.queryByText("french drain installation near hillsboro oregon")).not.toBeInTheDocument();
  },
};

const tabsOrganicFixture = createRankingsFixture();

// The Organic tab lists a different top 5: the long keyword wraps, "winterize sprinkler system" drops out.
export const TabsOrganicSelected: Story = {
  render: () => <RankingsCardStory fixture={tabsOrganicFixture} layout={"tabs"} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(await canvas.findByRole("tab", { name: /Google Organic Search/ }));
    await expect(await canvas.findByText("french drain installation near hillsboro oregon")).toBeInTheDocument();
    await expect(canvas.queryByText("winterize sprinkler system")).not.toBeInTheDocument();
  },
};

const expectTabsPaint = async (canvasElement: HTMLElement, state: string) => {
  const tabs = canvasElement.querySelector<HTMLElement>('[data-slot="tabs"]')!;
  await waitFor(() => expect(tabs.getAnimations({ subtree: true })).toHaveLength(0));
  await expectClassicPaint(tabs, state);
};

export const TabsPaint: Story = {
  render: () => <RankingsCardStory fixture={tabsLoadedFixture} layout={"tabs"} />,
  play: ({ canvasElement }) => expectTabsPaint(canvasElement, "light"),
};

export const TabsPaintDark: Story = {
  ...TabsPaint,
  globals: { theme: "dark" },
  play: ({ canvasElement }) => expectTabsPaint(canvasElement, "dark"),
};

const tabsLongLabelsFixture = {
  ...createRankingsFixture(),
  maps: { label: "Google Maps", keywords: MAPS_KEYWORDS },
  organic: { label: "Organische Google-Suchergebnisse", keywords: ORGANIC_KEYWORDS },
};

/** On a phone the tabs share the card's width: a long label wraps, and the bar grows with it. */
export const TabsPhoneLongLabels: Story = {
  render: () => <RankingsCardStory fixture={tabsLongLabelsFixture} layout={"tabs"} />,
  play: async ({ canvasElement }) => {
    const { innerWidth, innerHeight } = window;
    await page.viewport(360, 844);
    try {
      const scroller = within(canvasElement).getByRole("tablist").parentElement!;
      await expect(scroller.scrollWidth).toBeLessThanOrEqual(scroller.clientWidth);
      for (const tab of within(canvasElement).getAllByRole("tab")) {
        await expect(tab.scrollHeight, tab.textContent ?? "").toBeLessThanOrEqual(tab.clientHeight);
        await expect(tab.scrollWidth, tab.textContent ?? "").toBeLessThanOrEqual(tab.clientWidth);
      }
      await expectTabsPaint(canvasElement, "phone");
    } finally {
      await page.viewport(innerWidth, innerHeight);
    }
  },
};

const tabsBlurredFixture = createRankingsFixture({ keywordsDisplayed: 3, hasUpgrades: true });

// The plan shows 3 keywords and an upgrade offers more: keywords 4 and 5 of each tab are blurred.
export const TabsBlurredPastPlanLimit: Story = {
  render: () => <RankingsCardStory fixture={tabsBlurredFixture} layout={"tabs"} />,
};

const tabsHiddenFixture = createRankingsFixture({ keywordsDisplayed: 3, hasUpgrades: false });

// The plan shows 3 keywords and no upgrade offers more: each tab lists only its first 3 keywords.
export const TabsHiddenPastPlanLimit: Story = {
  render: () => <RankingsCardStory fixture={tabsHiddenFixture} layout={"tabs"} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByText("landscape drainage")).toBeInTheDocument();
    await expect(canvas.queryByText("landscape lighting hillsboro")).not.toBeInTheDocument();
  },
};

const tabsSeveralLocationsFixture = createRankingsFixture({
  rankingLocations: ["Hillsboro, OR", "Portland, OR", "Beaverton, OR"],
});

// Several ranking locations: the location under the title and the location menu button in the header.
export const TabsSeveralRankingLocations: Story = {
  render: () => <RankingsCardStory fixture={tabsSeveralLocationsFixture} layout={"tabs"} />,
};

const tabsLoadingFixture = createRankingsFixture({ mapsKeywords: [], organicKeywords: [], isLoading: true });

// The rankings request has not answered yet: five skeleton rows under the tabs.
export const TabsLoading: Story = {
  render: () => <RankingsCardStory fixture={tabsLoadingFixture} layout={"tabs"} />,
};

const tabsEmptyFixture = createRankingsFixture({ mapsKeywords: [], organicKeywords: [] });

// The location has no rankings yet (or the request failed): each tab says so.
export const TabsEmpty: Story = {
  render: () => <RankingsCardStory fixture={tabsEmptyFixture} layout={"tabs"} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByText("No rankings available")).toBeInTheDocument();
  },
};

const tabsNoWebsiteFixture = createRankingsFixture({ hasDomain: false });

// The location has no website: the whole card is the "Add website" upsell, Maps rankings included.
export const TabsNoWebsite: Story = {
  render: () => <RankingsCardStory fixture={tabsNoWebsiteFixture} layout={"tabs"} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByRole("button", { name: /Add website/ })).toBeInTheDocument();
  },
};

const rankingsFeatureUnavailableFixture = createRankingsFixture({ hasRankingsFeature: false });

// Without SEO.RANKINGS the card renders nothing (the dashboard does not mount it; the SEO tab keeps an empty frame).
export const RankingsFeatureUnavailable: Story = {
  render: () => <RankingsCardStory fixture={rankingsFeatureUnavailableFixture} layout={"tabs"} withoutCard />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByText("Top rankings")).not.toBeInTheDocument();
  },
};

/*
 * Columns layout — the Presence insights page and the SEO tab of the main dashboard
 */

const columnsLoadedFixture = createRankingsFixture({
  rankingLocations: ["Hillsboro, OR", "Portland, OR", "Beaverton, OR"],
});

// Insights page: both platforms side by side, the location select in the header.
export const ColumnsLoaded: Story = {
  render: () => <RankingsCardStory fixture={columnsLoadedFixture} layout={"columns"} maxWidth={1100} />,
};

const columnsWithoutHeaderFixture = createRankingsFixture();

// SEO tab: no title and no location select (the tab's own card carries the "Top Ranking Keywords" title).
export const ColumnsWithoutHeader: Story = {
  render: () => <RankingsCardStory fixture={columnsWithoutHeaderFixture} layout={"columns"} hideHeader maxWidth={1100} />,
};

const columnsLoadingFixture = createRankingsFixture({ mapsKeywords: [], organicKeywords: [], isLoading: true });

export const ColumnsLoading: Story = {
  render: () => <RankingsCardStory fixture={columnsLoadingFixture} layout={"columns"} maxWidth={1100} />,
};

const columnsEmptyFixture = createRankingsFixture({ mapsKeywords: [], organicKeywords: [] });

// No rankings: the columns show the same skeleton and loading animation as while loading (no empty message).
export const ColumnsEmpty: Story = {
  render: () => <RankingsCardStory fixture={columnsEmptyFixture} layout={"columns"} maxWidth={1100} />,
};
