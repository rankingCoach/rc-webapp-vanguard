import type { StoryObj } from "@storybook/react";
import { SbDecorator } from "@test-utils/get-storybook-decorator";
import React from "react";
import { expect, within } from "storybook/test";
import { PageSectionRecommended, type RecommendationCardProps } from "./PageSectionRecommended";

type Story = StoryObj<typeof PageSectionRecommended>;

export default {
  ...SbDecorator({
  title: "BuildingBlocks/PageSectionRecommended",
  component: PageSectionRecommended,

  extra: {
    argTypes: {
      hasBadge: {
        defaultValue: true,
      },
      buttonText: {
        defaultValue: "Find out how you can get listed",
      },
      title: {
        defaultValue: [
          "You're not listed in 19 directories.",
          "Publish your business now in all directories with one click.",
        ],
      },
      description: {
        defaultValue:
          "Upgrade to rankingCoach 360, and with just a few clicks, you can now automatically add your business to up to 25 top directories or take over existing entries.",
      },
    },
  },
}),
};

export const RecommendationCardStory = (props: RecommendationCardProps) => {
  return (
    <div style={{ padding: 100 }}>
      <PageSectionRecommended {...props} />
    </div>
  );
};

/**
 * Design language on: the body attribute rc-webapp's CustomerLayout sets (rc-webapp's stories use the
 * `rcDesignLanguage` toolbar global, which Vanguard's Storybook does not have).
 */
const designLanguageOn = () => {
  document.body.setAttribute("data-design-language", "");
  return () => document.body.removeAttribute("data-design-language");
};

// The board widths of the accent pass (GST-33): SWP-35 at 1440 px, the phone at 390 px.
const boardViewports = {
  viewport: {
    options: {
      boardDesktop: { name: "Board desktop 1440", styles: { width: "1440px", height: "1000px" }, type: "desktop" },
      boardPhone: { name: "Board phone 390", styles: { width: "390px", height: "844px" }, type: "mobile" },
    },
  },
};

/** A page that needs a connection (SWP-08 "Not connected"; the fine-tuning page without a Google Business Profile). */
const renderNotConnected = () => (
  <div style={{ padding: 32, maxWidth: 1200 }}>
    <PageSectionRecommended
      badgeText={"Needs your attention"}
      badgeTone={"attention"}
      title={"Adjust your business profile down to the last detail!"}
      description={[
        "In Profile fine tuning you will be able to add your business attributes and services.",
        "However, in order to access this feature, you need a Google Business Profile.",
      ]}
      buttonText={"Connect Google Business Profile"}
      onClick={() => undefined}
    />
  </div>
);

/** A recommendation (SWP-35): the default badge of an offer the product recommends. */
const renderRecommendation = () => (
  <div style={{ padding: 16, maxWidth: 1200 }}>
    <PageSectionRecommended
      title={"Adjust your business profile down to the last detail!"}
      description={["In Profile fine tuning you will be able to add your business attributes and services."]}
      buttonText={"Connect Google Business Profile"}
      onClick={() => undefined}
    />
  </div>
);

/** Design language on: a white card, the ribbon a flat warning tag above the title, the round main action. */
export const DesignLanguageOn: Story = {
  beforeEach: designLanguageOn,
  render: renderNotConnected,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByText("Needs your attention")).toBeInTheDocument();
    await expect(canvas.queryByText("Recommended")).toBeNull();
    await expect(canvas.getByTestId("PageSectionRecommended_Button")).toBeInTheDocument();
  },
};

/** Design language off: the frosted section with the tilted green ribbon, as today. */
export const DesignLanguageOff: Story = {
  render: renderNotConnected,
  play: async ({ canvasElement }) => {
    await expect(await within(canvasElement).findByText("Needs your attention")).toBeInTheDocument();
  },
};

/** The accent (SWP-35, GST-33): a recommendation is the accent pill "Recommended" above the title (1440 px). */
export const DesignLanguageRecommended: Story = {
  beforeEach: designLanguageOn,
  parameters: boardViewports,
  globals: { viewport: { value: "boardDesktop", isRotated: false } },
  render: renderRecommendation,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByTestId("PageSectionRecommended_Badge")).toHaveTextContent("Recommended");
  },
};

/** The same recommendation on a phone (390 px). */
export const DesignLanguageRecommendedOnAPhone: Story = {
  beforeEach: designLanguageOn,
  parameters: boardViewports,
  globals: { viewport: { value: "boardPhone", isRotated: false } },
  render: renderRecommendation,
  play: async ({ canvasElement }) => {
    await expect(await within(canvasElement).findByTestId("PageSectionRecommended_Badge")).toBeVisible();
  },
};

/** The same recommendation with the switch off: today's green ribbon "Recommendation". */
export const DesignLanguageOffRecommended: Story = {
  render: renderRecommendation,
  play: async ({ canvasElement }) => {
    await expect(await within(canvasElement).findByText("Recommendation")).toBeInTheDocument();
  },
};

export const ClassicPictureWithHostReset: Story = {
  render: () => (
    <section data-testid="recommendation-with-host-reset">
      <style>{':where([data-testid="recommendation-with-host-reset"]) div { margin: 0; }'}</style>
      <PageSectionRecommended title="Recommended" imageUrl="data:image/svg+xml,%3Csvg/%3E" />
    </section>
  ),
  play: async ({ canvasElement }) => {
    const picture = canvasElement.querySelector('[data-slot="page-section-recommended-image"]');
    await expect(picture).toBeVisible();
    await expect(getComputedStyle(picture!).marginRight).toBe('32px');
  },
};

export const DesignLanguagePictureWithLargeRootFont: Story = {
  ...ClassicPictureWithHostReset,
  beforeEach: designLanguageOn,
  parameters: boardViewports,
  globals: { viewport: { value: "boardDesktop", isRotated: false } },
  play: async ({ canvasElement }) => {
    const root = canvasElement.ownerDocument.documentElement;
    const previous = root.style.fontSize;
    root.style.fontSize = "20px";
    try {
      const picture = canvasElement.querySelector('[data-slot="page-section-recommended-image"]');
      await expect(picture).toBeVisible();
      await expect(getComputedStyle(picture!).marginRight).toBe("40px");
    } finally {
      root.style.fontSize = previous;
    }
  },
};
