import type { StoryObj } from "@storybook/react";
import { MediaOptionTiles } from "@common/MediaOptionTiles/MediaOptionTiles";
import { SbDecorator } from "@test-utils/get-storybook-decorator";
import { userEvent as browserEvents } from "@test-utils/storybook-browser-events";
import { readPresetStyles, withoutStorybookTheme } from "@test-utils/storybook-preset-styles";
import React, { useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { CheckBox } from "../CheckBox/CheckBox";
import { Link } from "../Link/Link";
import { Text } from "../Text/Text";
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
      shadcnLight: ['rgb(18, 52, 86)', 'oklch(0.97 0 0)', brandedFill, 'oklch(0.205 0 0)'],
      shadcnDark: ['rgb(18, 52, 86)', 'oklch(0.269 0 0)', brandedFill, 'oklch(0.922 0 0)'],
    });

    const fixture = canvas.getByTestId('theme-tokens');
    const readWash = () => {
      const probe = document.createElement('span');
      probe.style.backgroundImage = 'linear-gradient(color-mix(in srgb, #123456 6%, transparent), color-mix(in srgb, #123456 6%, transparent))';
      fixture.append(probe);
      try {
        return {
          actual: getComputedStyle(content).backgroundImage,
          intended: getComputedStyle(probe).backgroundImage,
        };
      } finally {
        probe.remove();
      }
    };
    const selectedWash = readPresetStyles(readWash);
    for (const scheme of ['shadcnLight', 'shadcnDark'] as const) {
      expect(selectedWash[scheme].actual).not.toBe('none');
      expect(selectedWash[scheme].actual).toBe(selectedWash[scheme].intended);
    }
    await browserEvents.hover(content);
    expect(content.matches(':hover')).toBe(true);
    expect(readPresetStyles(readWash)).toEqual(selectedWash);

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
      { name: "Stock Storybook", tint: "#f1f9ff", ink: "light-dark(#263349, #f6f9fc)", ground: "light-dark(#fff, #090d17)" },
      { name: "Direct Channel (shipped)", tint: "#ddf0f5", ink: "#263349", ground: "#fff" },
      { name: "Direct Channel (dark enabled)", tint: "#ddf0f5", ink: "light-dark(#263349, #f6f9fc)", ground: "light-dark(#fff, #090d17)" },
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
      for (const { name, tint, ink, ground } of hostPalettes) {
        fixture.style.setProperty("--p100", tint);
        fixture.style.setProperty("--fn-fg", ink);
        fixture.style.setProperty("--fn-bg", ground);
        try {
          const hosted = readPresetStyles(read);
          for (const look of ["shadcnLight", "shadcnDark"] as const) {
            assertContrast(hosted[look], `${name} ${look}`);
            expect.soft(hosted[look].fill, `${name} ${look} branded fill`).not.toBe(neutral[look].fill);
          }
        } finally {
          fixture.style.removeProperty("--p100");
          fixture.style.removeProperty("--fn-fg");
          fixture.style.removeProperty("--fn-bg");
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

type Palette = {
  name: string;
  ground?: string;
  ink?: string;
  link?: string;
  tint?: string;
  brand?: string;
  checkFill?: string;
  checkHoverFill?: string;
  divider?: string;
};

const stockPalette: Palette = {
  name: "Stock Storybook",
  ground: "light-dark(#fff, #090d17)",
  ink: "light-dark(#263349, #f6f9fc)",
  link: "light-dark(#0062ff, #6db3ff)",
  tint: "#f1f9ff",
  brand: "#0062ff",
  checkFill: "light-dark(#0062ff, #358cff)",
  checkHoverFill: "light-dark(#00369e, #0e52ca)",
  divider: "light-dark(#e6eaf0, #18212f)",
};
const directChannel: Palette = {
  name: "Direct Channel (shipped)",
  ground: "#fff",
  ink: "#263349",
  link: "#006a85",
  tint: "#ddf0f5",
  brand: "#006a85",
  checkFill: "#006a85",
  checkHoverFill: "#00495d",
  divider: "#e6eaf0",
};
const palettes: Palette[] = [
  stockPalette,
  directChannel,
  {
    ...directChannel,
    name: "Direct Channel (dark enabled)",
    ground: stockPalette.ground,
    ink: stockPalette.ink,
    link: "light-dark(#006a85, #83c2da)",
    checkFill: "light-dark(#006a85, #51a5c1)",
    checkHoverFill: "light-dark(#00495d, #26667c)",
    divider: stockPalette.divider,
  },
  { name: "Hostless" },
];

const rowContents = {
  plain: "Plain label",
  text: <Text color="--fn-fg" translate={false}>Text label</Text>,
  checkbox: <CheckBox label="Checkbox label" checked translate={false} />,
  link: <Link href="#tree-link" translate={false}>Link label</Link>,
};

function PaletteRows({ disabled = false }: { disabled?: boolean }) {
  return (
    <div data-testid="palette-rows" style={{ background: "var(--fn-bg, var(--dl-background))" }}>
      <style>{'[data-testid="palette-rows"] * { transition: none !important; }'}</style>
      {Object.entries(rowContents).map(([id, label]) => {
        const icon = id === "plain" ? <Icon>{IconNames.info}</Icon> : undefined;
        return (
          <TreeView key={id} value={id}>
            <TreeItem nodeId={id} label={label} disabled={disabled} icon={icon} />
            <TreeItem nodeId={`${id}-baseline`} label={label} icon={icon} />
          </TreeView>
        );
      })}
    </div>
  );
}

function paletteStyle(fixture: HTMLElement, palette: Palette) {
  const values = {
    "--fn-bg": palette.ground,
    "--fn-fg": palette.ink,
    "--fn-fg-cta": palette.link,
    "--fn-bg-cta": palette.checkFill,
    "--fn-bg-cta-hov": palette.checkHoverFill,
    "--fn-divider-gl": palette.divider,
    "--n000": palette.ground ? "white" : undefined,
    "--p100": palette.tint,
    "--p500": palette.brand,
    "--n600": palette.ground ? "#41506a" : undefined,
    "--n900": palette.ground ? "#01040b" : undefined,
  };
  for (const [token, value] of Object.entries(values)) {
    if (value !== undefined) fixture.style.setProperty(token, value === "" ? " " : value);
    else fixture.style.removeProperty(token);
  }
}

function contrastOverSurface(context: CanvasRenderingContext2D, ink: string, fill: string, surface: string, image: string) {
  context.clearRect(0, 0, 1, 1);
  const draw = (value: string) => {
    context.fillStyle = value;
    context.fillRect(0, 0, 1, 1);
  };
  const read = () => {
    const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
    return contrastLuminance(context, `rgb(${r}, ${g}, ${b})`);
  };
  draw(surface);
  draw(fill);
  // A solid gradient overlays the brand wash on the neutral surface. Chromium
  // and Firefox serialize the resulting computed color as color(srgb …).
  const wash = image.match(/^linear-gradient\((color\([^)]+\)|rgba?\([^)]+\)),\s*\1\)$/)?.[1];
  if (image !== "none") expect(wash, image).toBeDefined();
  if (wash) draw(wash);
  const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
  const background = `rgb(${r}, ${g}, ${b})`;
  const base = read();
  draw(background);
  draw(ink);
  const fg = read();
  return { ratio: (Math.max(base, fg) + 0.05) / (Math.min(base, fg) + 0.05), background };
}

type PaletteCase = {
  palette: Palette;
  rows: (keyof typeof rowContents)[];
  cue?: boolean;
  comparesBrand?: boolean;
  omitBrandWash?: boolean;
};

function paletteStory(cases: PaletteCase[], disabled = false): Story {
  return {
    beforeEach: withoutStorybookTheme,
    render: () => <PaletteRows disabled={disabled} />,
    play: async ({ canvasElement }) => {
      const fixture = within(canvasElement).getByTestId("palette-rows");
      const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
      try {
        for (const { palette, rows, cue, comparesBrand, omitBrandWash } of cases) {
          paletteStyle(fixture, palette);
          for (const id of rows) {
            const row = within(fixture).getByTestId(`tree-item-${id}-content`);
            const baseline = within(fixture).getByTestId(`tree-item-${id}-baseline-content`);
            // A browser that cannot parse the wash keeps the independent backing and edge.
            row.style.backgroundImage = omitBrandWash ? "none" : "";
            const labelSelector = id === "plain" ? "[data-slot=tree-item-label]" : "[data-slot=text]";
            const label = row.querySelector(labelSelector)!;
            const baselineLabel = baseline.querySelector(labelSelector)!;
            const iconSelector = id === "plain" ? "[data-slot=tree-item-icon] svg path" : ".vanguard-checkbox svg path";
            if (id === "plain" || id === "checkbox") {
              await waitFor(() => {
                expect(row.querySelector(iconSelector)).toBeTruthy();
                expect(baseline.querySelector(iconSelector)).toBeTruthy();
              });
            }
            for (const hover of [false, true]) {
              if (hover) await browserEvents.hover(row);
              else await browserEvents.unhover(row);
              expect(row.matches(":hover")).toBe(hover);
              const result = readPresetStyles(() => {
                const measure = (node: HTMLElement, element: Element, property: "fill" | "color" = "color") => {
                  const styles = getComputedStyle(node);
                  const surface = getComputedStyle(fixture).backgroundColor;
                  return contrastOverSurface(context, getComputedStyle(element)[property], styles.backgroundColor, surface, styles.backgroundImage);
                };
                const style = getComputedStyle(row);
                const labelPaint = measure(row, label);
                const baselinePaint = measure(baseline, baselineLabel);
                const measureIcon = (node: HTMLElement, ground: string) => {
                  const icon = node.querySelector(iconSelector);
                  if (!icon) return null;
                  const markSurface = icon.closest(".vanguard-checkbox");
                  return markSurface
                    ? contrastOverSurface(context, getComputedStyle(icon).fill, getComputedStyle(markSurface).backgroundColor, ground, "none")
                    : measure(node, icon, "fill");
                };
                return {
                  label: labelPaint,
                  baseline: baselinePaint,
                  icon: measureIcon(row, labelPaint.background),
                  baselineIcon: measureIcon(baseline, baselinePaint.background),
                  cue: style.boxShadow !== "none" && !style.boxShadow.includes("rgba(0, 0, 0, 0)"),
                  fill: style.backgroundColor,
                  image: style.backgroundImage,
                  ink: getComputedStyle(label).color,
                  baselineInk: getComputedStyle(baselineLabel).color,
                };
              });
              for (const scheme of ["shadcnLight", "shadcnDark"] as const) {
                const read = result[scheme];
                const probe = `${palette.name}, ${id}, ${scheme}, ${hover ? "selected hover" : "selected"}`;
                if (disabled) {
                  expect.soft(read.ink, probe).toBe(read.baselineInk);
                } else {
                  // A host can supply an already-low-contrast built-in checkbox
                  // label. The selection must retain its contrast in that case.
                  const minimum = id === "checkbox" ? Math.min(4.5, read.baseline.ratio) : 4.5;
                  expect.soft(read.label.ratio, probe).toBeGreaterThanOrEqual(minimum);
                }
                if (read.icon && read.baselineIcon && !disabled && comparesBrand) {
                  if (id === "checkbox") {
                    expect.soft(read.icon.ratio, `${probe}, checkbox glyph on its own fill`).toBeCloseTo(read.baselineIcon.ratio, 2);
                  } else {
                    expect.soft(read.icon.ratio, `${probe}, icon`).toBeGreaterThanOrEqual(Math.min(3, read.baselineIcon.ratio));
                  }
                }
                if (cue) {
                  expect.soft(read.cue, `${probe}, selection cue`).toBe(true);
                  expect.soft(read.image, `${probe}, invalid brand paint`).toBe("none");
                }
                if (comparesBrand && palette.brand) {
                  expect.soft(read.label.background, `${probe}, visible brand wash`).not.toBe(read.baseline.background);
                }
                if (comparesBrand && !palette.brand) {
                  expect.soft(read.fill, `${probe}, neutral fill`).toBe(scheme === "shadcnLight" ? "oklch(0.97 0 0)" : "oklch(0.269 0 0)");
                  expect.soft(read.cue, `${probe}, hostless edge`).toBe(false);
                }
              }
            }
          }
        }
      } finally {
        paletteStyle(fixture, { name: "Hostless" });
      }
    },
  };
}

export const SelectedRowBuiltInPaints = paletteStory(palettes.map(palette => ({
  palette, rows: ["plain", "text", "checkbox", "link"], comparesBrand: true,
})));
export const TranslucentSelectionPaint = paletteStory(["transparent", "rgb(255 255 255 / 5%)"].map(tint => ({
  palette: { ...stockPalette, name: tint, tint, brand: tint }, rows: ["plain"],
})));
export const SchemeAwareSelectionPaint = paletteStory([{
  palette: { ...stockPalette, name: "scheme-aware", tint: "light-dark(#14202e, #f1f9ff)", brand: "light-dark(#0062ff, #6db3ff)" },
  rows: ["plain", "text"],
}]);
export const MalformedSelectionPaint = paletteStory(["no-color", ""].map(tint => ({
  palette: { ...stockPalette, name: tint || "empty", tint, brand: tint }, rows: ["plain"], cue: true,
})));
export const UnsupportedBrandWash = paletteStory([{
  palette: stockPalette, rows: ["plain"], cue: true, omitBrandWash: true,
}]);
export const DisabledSelectedRowPaint = paletteStory([{ palette: stockPalette, rows: ["plain"] }], true);
