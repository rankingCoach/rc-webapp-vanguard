import React from "react";
import { Meta, StoryObj } from "@storybook/react";
import { expect } from "storybook/test";
import { ClosedRecommendationCard } from "./ClosedRecommendationCard";
import { IconNames } from "@vanguard/Icon/IconNames";

const meta: Meta<typeof ClosedRecommendationCard> = {
  title: "Components/RecommendationCard/ClosedRecommendationCard",
  component: ClosedRecommendationCard,
  parameters: {
    layout: "centered",
  },
  tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof ClosedRecommendationCard>;

export const Default: Story = {
  args: {
    title: "Recommendation Title",
    ctaText: "Take Action",
    ctaIcon: IconNames.arrowRight,
    ctaOnClick: () => console.log("CTA clicked"),
  },
};

export const WithDetails: Story = {
  args: {
    title: "Recommendation with Details",
    ctaText: "Take Action",
    ctaIcon: IconNames.arrowRight,
    ctaOnClick: () => console.log("CTA clicked"),
    details: (
      <div style={{ padding: "16px" }}>
        <h3>Detailed Information</h3>
        <p>
          This is the detailed information about the recommendation. It provides more context and
          explanation about what this recommendation means and how to act on it.
        </p>
        <p>
          You can include any React components here to create rich, interactive detail views.
        </p>
      </div>
    ),
  },
};

export const WithoutBorder: Story = {
  args: {
    title: "Recommendation without Border",
    ctaText: "Take Action",
    ctaIcon: IconNames.arrowRight,
    ctaOnClick: () => console.log("CTA clicked"),
    noBorder: true,
  },
};

export const AnimationTest: Story = {
  args: {
    title: "Test Animation",
    ctaText: "Take Action",
    ctaIcon: IconNames.arrowRight,
    ctaOnClick: () => console.log("CTA clicked"),
    details: (
      <div style={{ padding: "16px" }}>
        <h3>Animation Test</h3>
        <p>
          Click "Learn more" to see the animation between the regular view and the details view.
          The animation uses react-spring for a smooth transition effect.
        </p>
        <p>
          The animation includes fade, scale, and height transitions to create a visually pleasing
          effect when switching between the two states of the recommendation card.
        </p>
        <p>
          The height transition makes the card smoothly expand or contract based on the content,
          while the opacity and scale effects add a polished feel to the interaction.
        </p>
      </div>
    ),
  },
  play: async ({ canvasElement }) => {
    // This function will be executed after the story renders
    await expect(canvasElement.querySelector('[class*="animatedContainer"]')).not.toBeNull();
    await expect(canvasElement.querySelector('[class*="animatedItem"]')).not.toBeNull();
    
    // Verify that the animation styles are applied
    const animatedItem = canvasElement.querySelector('[class*="animatedItem"]');
    if (animatedItem) {
      const computedStyle = window.getComputedStyle(animatedItem);
      await expect(computedStyle.willChange).toContain('opacity');
      await expect(computedStyle.willChange).toContain('transform');
      await expect(computedStyle.willChange).toContain('height');
    }
    
    await new Promise((resolve) => setTimeout(resolve, 1000));
  },
};