import { SbDecorator } from "@test-utils/get-storybook-decorator";
import { readPresetStyles, withoutStorybookTheme } from "@test-utils/storybook-preset-styles";
import { baseStore } from "@stores/redux-base.store.ts";
import { expect, within } from "storybook/test";
import registry from "../../../vanguard-config/knobs.registry.json";
import { TextEditDrawer } from "./TextEditDrawer";
import { Story } from "./stories/_TextEditDrawer.default";
import { Default as _Default } from "./stories/Default.story";
import { WithDefaultValue as _WithDefaultValue } from "./stories/WithDefaultValue.story";
import { Required as _Required } from "./stories/Required.story";

import { DesignLanguage as _DesignLanguage } from "./stories/DesignLanguage.story";

export const DesignLanguage: Story = { ..._DesignLanguage };
export const Default: Story = { ..._Default };
export const WithDefaultValue: Story = { ..._WithDefaultValue };
export const Required: Story = { ..._Required };

// Vanguard 4's fluid title size: a host that wants it back sets the knob.
const FLUID_TITLE = "clamp(1.75rem, 5vw, 2.5rem)";

export const RestoreClassicTitleFontSize: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <TextEditDrawer title="Edit text" value="Draft" onClose={() => undefined} onSave={() => undefined} />
  ),
  play: async ({ canvasElement }) => {
    const { page } = await import("vitest/browser");
    const title = within(canvasElement).getByText("Edit text");
    const { body, head } = canvasElement.ownerDocument;
    const knob = registry.knobs.find(({ id }) => id === "textEditDrawer.titleFontSize")!;
    const style = document.createElement("style");
    const read = () => getComputedStyle(title).fontSize;
    const viewport = { width: window.innerWidth, height: window.innerHeight };
    try {
      for (const [width, fluidSize] of [[400, "28px"], [680, "34px"], [1280, "40px"]] as const) {
        await page.viewport(width, 900);
        const classic = readPresetStyles(() => {
          const look = body.getAttribute("data-design-language")!;
          body.removeAttribute("data-design-language");
          try {
            return read();
          } finally {
            body.setAttribute("data-design-language", look);
          }
        });
        const stock = readPresetStyles(read);
        style.textContent = `@layer vanguard.config {
          body[data-design-language='default'] { ${knob.var}: ${FLUID_TITLE}; }
        }`;
        head.append(style);
        const restored = readPresetStyles(read);
        style.remove();
        for (const scheme of ["defaultLookLight", "defaultLookDark"] as const) {
          expect(classic[scheme], `classic at ${width}px`).toBe("20px");
          expect(stock[scheme], `stock default at ${width}px`).toBe("20px");
          expect.soft(restored[scheme], `${scheme} restored at ${width}px`).toBe(fluidSize);
        }
      }
    } finally {
      style.remove();
      await page.viewport(viewport.width, viewport.height);
    }
  },
};

export default {
  ...SbDecorator({
    title: "Vanguard/CustomDrawers/TextEditDrawer",
    component: TextEditDrawer,
    opts: {
      withRedux: true,
      customStore: baseStore,
    },
  }),
};
