import type { StoryObj } from "@storybook/react-vite";
import { UpsellingTrigger, type UpsellingTriggerProps } from "./UpsellingTrigger";
import React from "react";
import { SbDecorator } from "@test-utils/get-storybook-decorator";
import { userEvent } from "@test-utils/storybook-browser-events";
import { forEachPaintPalette, renderedGlyphContrast } from "@test-utils/storybook-glyph-paint";
import { readPresetStyles, withoutStorybookTheme } from "@test-utils/storybook-preset-styles";
import { expect, fn, within } from "storybook/test";

export default {
  ...SbDecorator({
  title: "BuildingBlocks/UpsellingTrigger",
  component: UpsellingTrigger,
}),
};

export const UpsellingTriggerStory = (props: UpsellingTriggerProps) => {
  const {
    productName = "rankingcoach",
    onclick = () => {
      alert("click");
    },
  } = props;
  return (
    <div>
      <UpsellingTrigger {...props} productName={productName} onclick={onclick} />
    </div>
  );
};

export const UpsellingDebtPaint: StoryObj<typeof UpsellingTrigger> = {
  args: { productName: "rankingcoach", onclick: fn() },
  beforeEach: withoutStorybookTheme,
  render: (args) => (
    <>
      <UpsellingTrigger {...args} />
      <div style={{ "--i100": "#aaccee", "--i500": "#224466" } as React.CSSProperties}>
        <UpsellingTrigger {...args} />
      </div>
    </>
  ),
  play: ({ canvasElement }) => {
    const [plain, branded] = canvasElement.querySelectorAll('[data-slot="upselling-trigger"]');
    const paint = (banner: Element) => {
      const style = getComputedStyle(banner);
      return {
        fill: style.backgroundImage,
        top: [style.borderTopWidth, style.borderTopColor],
        bottom: [style.borderBottomWidth, style.borderBottomColor],
      };
    };
    const expected = (fill: string, border: string) => {
      const probe = document.createElement("span");
      probe.style.backgroundImage = `linear-gradient(93.58deg, color-mix(in srgb, ${fill} 20%, transparent) 0%, ${fill} 100%)`;
      probe.style.borderBlock = `2px solid color-mix(in srgb, ${border} 5%, transparent)`;
      canvasElement.append(probe);
      const styles = paint(probe);
      probe.remove();
      return styles;
    };
    const styles = readPresetStyles(() => ({ plain: paint(plain), branded: paint(branded) }));
    const brandPaint = expected("#aaccee", "#224466");
    expect({ light: styles.defaultLookLight, dark: styles.defaultLookDark }).toEqual({
      light: { plain: expected("oklch(0.97 0 0)", "oklch(0.205 0 0)"), branded: brandPaint },
      dark: { plain: expected("oklch(0.269 0 0)", "oklch(0.922 0 0)"), branded: brandPaint },
    });
  },
};

export const TransparentHoverOnLocalSurfaces: StoryObj<typeof UpsellingTrigger> = {
  args: { productName: "rankingcoach", onclick: fn() },
  beforeEach: withoutStorybookTheme,
  render: (args) => (
    <div data-testid="upsell-surface" style={{ padding: 16 }}>
      <UpsellingTrigger {...args} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const surface = canvas.getByTestId("upsell-surface");
    const button = canvas.getByRole("button", { name: "Learn more" });
    const label = within(button).getByText("Learn more");
    button.style.transition = "none";
    try {
      await forEachPaintPalette(surface, async (palette) => {
        await userEvent.hover(button);
        expect(button.matches(":hover")).toBe(true);
        expect.soft(getComputedStyle(button).backgroundColor, palette).toBe("rgba(0, 0, 0, 0)");
        expect.soft(await renderedGlyphContrast(label), palette).toBeGreaterThanOrEqual(4.5);
      });
    } finally {
      button.style.removeProperty("transition");
    }
  },
};
