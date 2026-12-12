import type { StoryObj } from "@storybook/react";
import { MediaOptionTiles } from "@common/MediaOptionTiles/MediaOptionTiles";
import { SbDecorator } from "@test-utils/get-storybook-decorator";
import { userEvent as browserEvents } from "@test-utils/storybook-browser-events";
import { readPresetStyles, withoutStorybookTheme } from "@test-utils/storybook-preset-styles";
import React, { useState } from "react";
import { expect, userEvent, within } from "storybook/test";

import { DataTable, DataTableBody, DataTableCell, DataTableRow } from "../DataTable/DataTable";
import { Icon } from "../Icon/Icon";
import { IconNames } from "../Icon/IconNames";
import { VanguardThemeProvider } from "../VanguardThemeProvider/VanguardThemeProvider";
import { TreeItem } from "./TreeItem";
import { TreeView } from "./TreeView";

type Story = StoryObj<typeof TreeView>;

const Items = () => (
  <>
    <TreeItem nodeId="home" label="Home">
      <TreeItem nodeId="home.hero" label="Hero section">
        <TreeItem nodeId="home.hero.title" label="title: Welcome" />
        <TreeItem nodeId="home.hero.image" label="image: hero.png" />
      </TreeItem>
      <TreeItem nodeId="home.contact" label="Contact section" />
    </TreeItem>
    <TreeItem nodeId="about" label="About" icon={<Icon>{IconNames.info}</Icon>} />
    <TreeItem nodeId="legal" label="Legal (disabled)" disabled>
      <TreeItem nodeId="legal.imprint" label="Imprint" />
    </TreeItem>
  </>
);

export const Default: Story = {
  render: () => (
    <TreeView aria-label="pages" defaultExpanded={["home"]}>
      <Items />
    </TreeView>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("tree", { name: "pages" })).toBeInTheDocument();
    await userEvent.click(canvas.getByTestId("tree-item-home.hero-content"));
    await expect(canvas.getByText("title: Welcome")).toBeVisible();
    await expect(canvas.getByTestId("tree-item-home.hero")).toHaveAttribute("aria-selected", "true");
  },
};

const ControlledTree = () => {
  const [expanded, setExpanded] = useState<string[]>(["home", "home.hero"]);
  const [selected, setSelected] = useState<string>("home.hero.title");
  return (
    <div style={{ display: "grid", gap: 8 }}>
      <TreeView
        aria-label="controlled pages"
        expanded={expanded}
        onExpandedChange={(nodeIds) => setExpanded(nodeIds)}
        value={selected}
        onValueChange={(nodeId) => setSelected(nodeId)}
        showIndentGuide
        dense
      >
        <Items />
      </TreeView>
      <span data-testid="selected">{selected}</span>
    </div>
  );
};

export const ControlledDenseWithIndentGuide: Story = {
  render: () => <ControlledTree />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByTestId("tree-item-home.contact-content"));
    await expect(canvas.getByTestId("selected")).toHaveTextContent("home.contact");
    await userEvent.keyboard("{ArrowUp}");
    await expect(canvas.getByTestId("tree-item-home.hero.image")).toHaveFocus();
  },
};

export default {
  ...SbDecorator({
    title: "Vanguard/TreeView",
    component: TreeView,
  }),
};

export const PresetSelectionAndFocus: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div data-testid="theme-tokens" style={{ '--p100': '#badcee', '--p500': '#123456' } as React.CSSProperties}>
      <TreeView defaultValue="home"><Items /></TreeView>
      <VanguardThemeProvider config={{ behaviour: { 'table.rendering': 'legacy' } }}>
        <DataTable>
          <DataTableBody>
            <DataTableRow selected><DataTableCell>Selected row</DataTableCell></DataTableRow>
          </DataTableBody>
        </DataTable>
      </VanguardThemeProvider>
      <MediaOptionTiles name="shape" groupLabel="Shape" value="square"
        options={[{ value: 'square', labelText: 'Square', glyph: null }]}
        onChange={() => {}}
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.tab();
    await expect(canvas.getByTestId('tree-item-home')).toHaveFocus();
    const content = canvas.getByTestId('tree-item-home-content');
    const cell = canvas.getByRole('cell', { name: 'Selected row' });
    const tile = canvas.getByRole('radio', { name: 'Square' }).closest('label')!;
    tile.style.transition = 'none';
    const read = () => {
      const tree = getComputedStyle(content);
      return [tree.outlineColor, tree.backgroundColor, getComputedStyle(cell).backgroundColor, getComputedStyle(tile).borderTopColor];
    };
    const brandedFill = 'rgb(186, 220, 238)';
    const reseller = ['rgb(18, 52, 86)', brandedFill, brandedFill, 'rgb(18, 52, 86)'];
    // Keep the table in legacy mode while readPresetStyles changes only the CSS look.
    expect(readPresetStyles(read)).toEqual({
      designLanguageLight: reseller,
      designLanguageDark: reseller,
      shadcnLight: ['rgb(18, 52, 86)', brandedFill, brandedFill, 'oklch(0.205 0 0)'],
      shadcnDark: ['rgb(18, 52, 86)', brandedFill, brandedFill, 'oklch(0.922 0 0)'],
    });

    const fixture = canvas.getByTestId('theme-tokens');
    await browserEvents.hover(content);
    expect(content.matches(':hover')).toBe(true);
    const selectedHover = readPresetStyles(() => getComputedStyle(content).backgroundColor);
    expect(selectedHover.shadcnLight).toBe(brandedFill);
    expect(selectedHover.shadcnDark).toBe(brandedFill);

    const other = canvas.getByTestId('tree-item-about-content');
    fixture.style.setProperty('--fn-bg-hov-n-gl', '#93a2b1');
    try {
      await browserEvents.hover(other);
      expect(other.matches(':hover')).toBe(true);
      const brandedHover = readPresetStyles(() => getComputedStyle(other).backgroundColor);
      expect(brandedHover.shadcnLight).toBe('rgb(147, 162, 177)');
      expect(brandedHover.shadcnDark).toBe('rgb(147, 162, 177)');
    } finally {
      fixture.style.removeProperty('--fn-bg-hov-n-gl');
    }

    fixture.style.removeProperty('--p100');
    fixture.style.removeProperty('--p500');
    try {
      const neutral = readPresetStyles(() => {
        expect(getComputedStyle(cell).getPropertyValue('--p100').trim()).toBe('');
        return [getComputedStyle(content).backgroundColor, getComputedStyle(cell).backgroundColor];
      });
      expect(neutral.shadcnLight).toEqual(['oklch(0.97 0 0)', 'oklch(0.97 0 0)']);
      expect(neutral.shadcnDark).toEqual(['oklch(0.269 0 0)', 'oklch(0.269 0 0)']);

      const hostlessHover = readPresetStyles(() => getComputedStyle(other).backgroundColor);
      expect(hostlessHover.shadcnLight).toBe('oklch(0.97 0 0)');
      expect(hostlessHover.shadcnDark).toBe('oklch(0.269 0 0)');

      await browserEvents.hover(content);
      const hostlessSelectedHover = readPresetStyles(() => getComputedStyle(content).backgroundColor);
      expect(hostlessSelectedHover.shadcnLight).toBe('oklch(0.97 0 0)');
      expect(hostlessSelectedHover.shadcnDark).toBe('oklch(0.269 0 0)');
    } finally {
      fixture.style.setProperty('--p100', '#badcee');
      fixture.style.setProperty('--p500', '#123456');
    }
  },
};

export const TreeDebtPaint: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <TreeView aria-label="pages" defaultExpanded={["home"]} showIndentGuide>
      <Items />
    </TreeView>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const group = canvas.getByRole("group");
    const about = canvas.getByTestId("tree-item-about-content");
    const disabled = canvas.getByTestId("tree-item-legal-content");

    await browserEvents.hover(about);
    const paint = readPresetStyles(() => ({
      ink: getComputedStyle(canvas.getByText("About")).color,
      guide: [getComputedStyle(group).borderLeftWidth, getComputedStyle(group).borderLeftColor],
      hover: getComputedStyle(about).backgroundColor,
    }));
    await browserEvents.hover(disabled);
    const disabledPaint = readPresetStyles(() => getComputedStyle(disabled).backgroundColor);

    expect({
      light: { ...paint.shadcnLight, disabled: disabledPaint.shadcnLight },
      dark: { ...paint.shadcnDark, disabled: disabledPaint.shadcnDark },
    }).toEqual({
      light: {
        ink: "oklch(0.145 0 0)",
        guide: ["1px", "oklch(0.922 0 0)"],
        hover: "oklch(0.97 0 0)",
        disabled: "rgba(0, 0, 0, 0)",
      },
      dark: {
        ink: "oklch(0.985 0 0)",
        guide: ["1px", "oklch(1 0 0 / 0.1)"],
        hover: "oklch(0.269 0 0)",
        disabled: "rgba(0, 0, 0, 0)",
      },
    });
  },
};

export const HostlessFocusOutline: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <button>Before tree</button>
      <TreeView aria-label="pages"><Items /></TreeView>
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    canvas.getByRole('button', { name: 'Before tree' }).focus();
    await browserEvents.tab();
    await expect(canvas.getByTestId('tree-item-home')).toHaveFocus();
    const content = canvas.getByTestId('tree-item-home-content');
    const read = () => {
      const paint = getComputedStyle(content);
      return [paint.outlineWidth, paint.outlineStyle, paint.outlineColor, paint.outlineOffset];
    };
    const colors = readPresetStyles(read);
    expect.soft(colors.shadcnLight).toEqual(['2px', 'solid', 'oklch(0.708 0 0 / 0.5)', '-2px']);
    expect.soft(colors.shadcnDark).toEqual(['2px', 'solid', 'oklch(0.556 0 0 / 0.5)', '-2px']);

    content.style.setProperty('--p500', '#123456');
    try {
      const hosted = readPresetStyles(read);
      expect(hosted.shadcnLight).toEqual(['2px', 'solid', 'rgb(18, 52, 86)', '-2px']);
      expect(hosted.shadcnDark).toEqual(hosted.shadcnLight);
    } finally {
      content.style.removeProperty('--p500');
    }
  },
};

function contrastLuminance(context: CanvasRenderingContext2D, color: string) {
  context.clearRect(0, 0, 1, 1);
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const [r, g, b] = Array.from(context.getImageData(0, 0, 1, 1).data, (value) => {
    const channel = value / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export const SelectedLabelContrast: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div data-testid="selection-palettes">
      <TreeView defaultValue="selected">
        <TreeItem nodeId="selected" label="Selected label" />
      </TreeView>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const fixture = canvas.getByTestId("selection-palettes");
    const content = canvas.getByTestId("tree-item-selected-content");
    const label = canvas.getByText("Selected label");
    const pixel = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    const read = () => ({
      fill: getComputedStyle(content).backgroundColor,
      ink: getComputedStyle(label).color,
    });
    // The full stylesheets are also tested in the legacy pixel fixture. Only the two
    // palette tokens TreeView reads for the selected pair are needed in this story.
    const hostPalettes = [
      { name: "Stock Storybook", tint: "#f1f9ff", ink: "light-dark(#263349, #f6f9fc)" },
      { name: "Direct Channel (shipped)", tint: "#ddf0f5", ink: "#263349" },
      { name: "Direct Channel (dark enabled)", tint: "#ddf0f5", ink: "light-dark(#263349, #f6f9fc)" },
    ];
    const assertPalettes = () => {
      const neutral = readPresetStyles(read);
      const assertContrast = ({ fill, ink }: ReturnType<typeof read>, name: string) => {
        const a = contrastLuminance(pixel, fill);
        const b = contrastLuminance(pixel, ink);
        expect.soft((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05), name).toBeGreaterThanOrEqual(4.5);
      };

      for (const look of ["shadcnLight", "shadcnDark"] as const) {
        assertContrast(neutral[look], `Hostless ${look}`);
      }
      for (const { name, tint, ink } of hostPalettes) {
        fixture.style.setProperty("--p100", tint);
        fixture.style.setProperty("--fn-fg", ink);
        try {
          const hosted = readPresetStyles(read);
          for (const look of ["shadcnLight", "shadcnDark"] as const) {
            assertContrast(hosted[look], `${name} ${look}`);
            expect.soft(hosted[look].fill, `${name} ${look} branded fill`).not.toBe(neutral[look].fill);
          }
        } finally {
          fixture.style.removeProperty("--p100");
          fixture.style.removeProperty("--fn-fg");
        }
      }
    };
    expect(content.matches(":hover")).toBe(false);
    assertPalettes();
    await browserEvents.hover(content);
    expect(content.matches(":hover")).toBe(true);
    assertPalettes();
  },
};
