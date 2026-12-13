import type { StoryObj } from "@storybook/react";
import { MediaOptionTiles } from "@common/MediaOptionTiles/MediaOptionTiles";
import { SbDecorator } from "@test-utils/get-storybook-decorator";
import { forEachPaintPalette, renderedGlyphContrast } from "@test-utils/storybook-glyph-paint";
import { userEvent as browserEvents } from "@test-utils/storybook-browser-events";
import { readPresetStyles, withoutStorybookTheme } from "@test-utils/storybook-preset-styles";
import React, { useState } from "react";
import { expect, userEvent, within } from "storybook/test";

import { DataTable, DataTableBody, DataTableCell, DataTableRow } from "../DataTable/DataTable";
import { Icon } from "../Icon/Icon";
import { IconNames } from "../Icon/IconNames";
import { Link } from "../Link/Link";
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
    opts: { description: "In the default look, the selected row adds a marker using the host brand colour as supplied." },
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
      defaultLookLight: ['rgb(18, 52, 86)', 'oklch(0.97 0 0)', brandedFill, 'oklch(0.205 0 0)'],
      defaultLookDark: ['rgb(18, 52, 86)', 'oklch(0.269 0 0)', brandedFill, 'oklch(0.922 0 0)'],
    });

    const fixture = canvas.getByTestId('theme-tokens');
    fixture.style.removeProperty('--p100');
    fixture.style.removeProperty('--p500');
    try {
      const neutral = readPresetStyles(() => {
        expect(getComputedStyle(cell).getPropertyValue('--p100').trim()).toBe('');
        return [getComputedStyle(content).backgroundColor, getComputedStyle(cell).backgroundColor];
      });
      expect(neutral.defaultLookLight).toEqual(['oklch(0.97 0 0)', 'oklch(0.97 0 0)']);
      expect(neutral.defaultLookDark).toEqual(['oklch(0.269 0 0)', 'oklch(0.269 0 0)']);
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
      light: { ...paint.defaultLookLight, disabled: disabledPaint.defaultLookLight },
      dark: { ...paint.defaultLookDark, disabled: disabledPaint.defaultLookDark },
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
    expect.soft(colors.defaultLookLight).toEqual(['2px', 'solid', 'oklch(0.708 0 0 / 0.5)', '-2px']);
    expect.soft(colors.defaultLookDark).toEqual(['2px', 'solid', 'oklch(0.556 0 0 / 0.5)', '-2px']);

    content.style.setProperty('--p500', '#123456');
    try {
      const hosted = readPresetStyles(read);
      expect(hosted.defaultLookLight).toEqual(['2px', 'solid', 'rgb(18, 52, 86)', '-2px']);
      expect(hosted.defaultLookDark).toEqual(hosted.defaultLookLight);
    } finally {
      content.style.removeProperty('--p500');
    }
  },
};

export const SelectedBrandMarker: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div data-testid="local-tree-surface">
      <TreeView aria-label="Branded selected page" defaultValue="selected">
        <TreeItem nodeId="selected" label={<Link href="#selected">Selected page</Link>} />
        <TreeItem nodeId="unselected" label="Another page" />
      </TreeView>
      <TreeView aria-label="Disabled selected page" defaultValue="disabled">
        <TreeItem nodeId="disabled" label="Unavailable page" disabled />
      </TreeView>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const surface = canvas.getByTestId("local-tree-surface");
    const row = canvas.getByTestId("tree-item-selected-content");
    const label = canvas.getByText("Selected page");
    const unselected = canvas.getByTestId("tree-item-unselected-content");
    const disabled = canvas.getByTestId("tree-item-disabled-content");

    await forEachPaintPalette(surface, async (palette) => {
      const isHostless = palette.startsWith("hostless");
      const hasDarkPalette = palette.endsWith("dark") && !palette.startsWith("Direct Channel shipped");
      const neutralFill = hasDarkPalette ? "oklch(0.269 0 0)" : "oklch(0.97 0 0)";
      const neutralMarker = hasDarkPalette ? "oklch(0.922 0 0)" : "oklch(0.205 0 0)";

      await browserEvents.unhover(row);
      const initialLabelWidth = label.getBoundingClientRect().width;
      for (const state of ["selected", "selected and hovered"]) {
        if (state === "selected and hovered") await browserEvents.hover(row);
        const marker = getComputedStyle(row, "::before");
        expect(getComputedStyle(row).backgroundColor, `${palette} / ${state} fill`).toBe(neutralFill);
        expect(marker.backgroundColor, `${palette} / ${state} marker`).toBe(
          isHostless ? neutralMarker : getComputedStyle(label).color,
        );
        expect(marker.width).toBe("3px");
        expect(marker.pointerEvents).toBe("none");
        expect(label.getBoundingClientRect().width).toBe(initialLabelWidth);
        expect(await renderedGlyphContrast(label), `${palette} / ${state} label`).toBeGreaterThanOrEqual(4.5);
      }
      expect(getComputedStyle(unselected, "::before").content).toBe("none");
      expect(getComputedStyle(disabled, "::before").content).toBe("none");

      const originalHost = surface.style.getPropertyValue("--fn-fg-cta");
      surface.style.removeProperty("--fn-fg-cta");
      surface.style.setProperty("--p500", "#4666aa");
      try {
        expect(getComputedStyle(row, "::before").backgroundColor).toBe("rgb(70, 102, 170)");
        for (const faintMarker of ["transparent", "rgb(70 102 170 / 0.005)"]) {
          surface.style.setProperty("--p500", faintMarker);
          expect(getComputedStyle(row).backgroundColor).toBe(neutralFill);
          expect(canvas.getByTestId("tree-item-selected")).toHaveAttribute("aria-selected", "true");
          expect(await renderedGlyphContrast(label)).toBeGreaterThanOrEqual(4.5);
        }
        for (const malformed of [" ", "not-a-color", "transparent"]) {
          surface.style.setProperty("--fn-fg-cta", malformed);
          expect(getComputedStyle(row, "::before").backgroundColor).toBe("rgba(0, 0, 0, 0)");
          expect(getComputedStyle(row).backgroundColor).toBe(neutralFill);
        }
      } finally {
        if (originalHost) surface.style.setProperty("--fn-fg-cta", originalHost);
        else surface.style.removeProperty("--fn-fg-cta");
        surface.style.removeProperty("--p500");
      }
    });
  },
};
