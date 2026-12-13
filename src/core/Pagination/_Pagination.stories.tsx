import type { StoryObj } from "@storybook/react";
import { SbDecorator } from "@test-utils/get-storybook-decorator";
import { userEvent as browserEvents } from "@test-utils/storybook-browser-events";
import { readPresetStyles, withoutStorybookTheme } from "@test-utils/storybook-preset-styles";
import { VanguardThemeProvider } from "@vanguard/VanguardThemeProvider/VanguardThemeProvider";
import React, { type CSSProperties, useState } from "react";
import { expect, userEvent, within } from "storybook/test";

import { Pagination } from "./Pagination";

type Story = StoryObj<typeof Pagination>;

const Controlled = (props: { shape?: "circular" | "rounded"; size?: "small" | "medium" | "large" }) => {
  const [page, setPage] = useState(1);
  return <Pagination count={10} page={page} onPageChange={setPage} {...props} />;
};

export const Default: Story = {
  render: () => <Controlled />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Go to page 2" }));
    await expect(canvas.getByRole("button", { name: "page 2" })).toHaveAttribute("aria-current", "page");
  },
};

export const RoundedSmall: Story = {
  render: () => <Controlled shape="rounded" size="small" />,
};

export const Disabled: Story = {
  render: () => <Pagination count={5} page={3} disabled />,
};

export const LegacyDisabledAppearance: Story = {
  render: () => (
    <div style={{ '--fn-bg-cta': '#006a85', '--fn-fg-cta': '#006a85' } as CSSProperties}>
      <Pagination count={5} page={3} disabled />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const currentPage = within(canvasElement).getByRole('button', { name: 'page 3' });
    await expect(currentPage).toBeDisabled();
    currentPage.style.transition = 'none';
    const { designLanguageLight } = readPresetStyles(() => {
      const style = getComputedStyle(currentPage);
      return { fill: style.backgroundColor, ink: style.color };
    });
    expect(designLanguageLight).toEqual({ fill: 'rgba(0, 0, 0, 0.08)', ink: 'rgba(0, 0, 0, 0.26)' });
  },
};

export const PresetAppearance: Story = {
  render: () => (
    <div id="pagination-presets">
      <style>{'#pagination-presets button { transition: none }'}</style>
      <div style={{
        '--fn-bg-cta': 'initial',
        '--fn-bg-hov-n-gl': 'initial',
        '--fn-fg-cta': 'initial',
        '--fn-bg-cta-fg': 'initial',
        '--button-secondary-background-color': 'initial',
        '--button-secondary-text-color': 'initial',
      } as CSSProperties}>
        <Pagination count={5} page={2} testId="pagination-clean" />
      </div>
      <div style={{ '--fn-bg-cta': '#123456', '--button-secondary-background-color': '#234567' } as CSSProperties}>
        <Pagination count={5} page={2} testId="pagination-themed" />
      </div>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const clean = within(canvas.getByTestId('pagination-clean'));
    const themed = within(canvas.getByTestId('pagination-themed')).getByRole('button', { name: 'page 2' });
    const active = clean.getByRole('button', { name: 'page 2' });
    const ghost = clean.getByRole('button', { name: 'Go to page 3' });
    await browserEvents.hover(ghost);
    const baseline = {
      active: ['32px', '32px', '16px', '0px', 'none'],
      fill: 'rgba(0, 0, 0, 0)',
      border: 'rgb(38, 51, 73)',
      shadow: 'none',
      ghost: ['32px', '32px', '16px', 'rgba(0, 0, 0, 0)'],
      themedFill: 'rgb(18, 52, 86)',
    };
    const defaultLook = {
      active: ['36px', '36px', '8px', '1px', 'solid'],
      shadow: 'rgba(0, 0, 0, 0.05) 0px 1px 2px 0px',
      themedFill: 'rgb(35, 69, 103)',
    };
    expect(readPresetStyles(() => {
      const current = getComputedStyle(active);
      const other = getComputedStyle(ghost);
      return {
        active: [current.width, current.height, current.borderTopLeftRadius, current.borderTopWidth, current.borderTopStyle],
        fill: current.backgroundColor,
        border: current.borderTopColor,
        shadow: current.boxShadow,
        ghost: [other.width, other.height, other.borderTopLeftRadius, other.backgroundColor],
        themedFill: getComputedStyle(themed).backgroundColor,
      };
    })).toEqual({
      designLanguageLight: baseline,
      designLanguageDark: { ...baseline, border: 'rgb(246, 249, 252)' },
      defaultLookLight: {
        ...defaultLook,
        fill: 'oklch(1 0 0)',
        border: 'rgb(185, 197, 216)',
        ghost: ['36px', '36px', '8px', 'oklch(0.97 0 0)'],
      },
      defaultLookDark: {
        ...defaultLook,
        fill: 'oklch(1 0 0 / 0.045)',
        border: 'rgb(38, 51, 73)',
        ghost: ['36px', '36px', '8px', 'oklch(0.269 0 0)'],
      },
    });
  },
};

export default {
  ...SbDecorator({
    title: "Vanguard/Pagination",
    component: Pagination,
  }),
};

export const HostlessOutlinePaint: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <Pagination count={5} page={2} testId="hostless-pagination" />
      <div style={{
        '--fn-bg-cta': '#123456', '--fn-fg-cta': '#abcdef', '--fn-bg-cta-fg': '#fedcba',
        '--button-secondary-background-color': '#654321', '--button-secondary-text-color': '#fedcba',
      } as CSSProperties}>
        <Pagination count={5} page={2} testId="reseller-pagination" />
      </div>
    </>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const page = (id: string) => within(canvas.getByTestId(id)).getByRole('button', { name: 'page 2' });
    const active = page('hostless-pagination');
    const branded = page('reseller-pagination');
    active.style.transition = 'none';
    branded.style.transition = 'none';
    const read = () => [active, branded].map((button) => {
      const css = getComputedStyle(button);
      return [css.backgroundColor, css.color];
    });
    const reseller = ['rgb(18, 52, 86)', 'rgb(254, 220, 186)'];
    const outline = ['rgb(101, 67, 33)', 'rgb(254, 220, 186)'];
    expect(readPresetStyles(read)).toEqual({
      designLanguageLight: [['rgba(0, 0, 0, 0)', 'rgb(0, 0, 0)'], reseller],
      designLanguageDark: [['rgba(0, 0, 0, 0)', 'rgb(255, 255, 255)'], reseller],
      defaultLookLight: [['oklch(1 0 0)', 'oklch(0.145 0 0)'], outline],
      defaultLookDark: [['oklch(1 0 0 / 0.045)', 'oklch(0.985 0 0)'], outline],
    });
  },
};

export const DirectChannelSelectedInk: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      {/* Relevant declarations compiled from rc-webapp's Direct Channel theme (dark generation disabled). */}
      <style>{`:root {
        --fn-bg-cta: #006a85;
        --fn-fg-cta: #006a85;
        --fn-bg-cta-fg: white;
        --fn-bg-cta-hov: #00495d;
        --button-secondary-background-color: white;
        --button-secondary-text-color: #263349;
        --button-secondary-border-color: #b9c5d8;
        --button-secondary-hover-background-color: #f6f9fc;
        --button-secondary-hover-text-color: #006a85;
      }`}</style>
      <Pagination count={5} page={2} />
    </>
  ),
  play: async ({ canvasElement }) => {
    const currentPage = within(canvasElement).getByRole('button', { name: 'page 2' });
    currentPage.style.transition = 'none';
    const paint = () => {
      const css = getComputedStyle(currentPage);
      return [css.backgroundColor, css.color, css.borderTopColor];
    };
    const outline = ['rgb(255, 255, 255)', 'rgb(38, 51, 73)', 'rgb(185, 197, 216)'];
    const legacy = ['rgb(0, 106, 133)', 'rgb(255, 255, 255)', 'rgb(255, 255, 255)'];
    const readClassic = () => {
      const body = canvasElement.ownerDocument.body;
      const previous = body.getAttribute('data-design-language');
      body.removeAttribute('data-design-language');
      try {
        return paint();
      } finally {
        if (previous !== null) body.setAttribute('data-design-language', previous);
      }
    };
    expect(readClassic()).toEqual(legacy);
    expect(readPresetStyles(paint)).toEqual({
      designLanguageLight: legacy, designLanguageDark: legacy,
      defaultLookLight: outline, defaultLookDark: outline,
    });
    await browserEvents.hover(currentPage);
    const hover = ['rgb(246, 249, 252)', 'rgb(0, 106, 133)', 'rgb(185, 197, 216)'];
    const hovered = readPresetStyles(paint);
    const legacyHover = ['rgb(0, 73, 93)', legacy[1], legacy[2]];
    expect(readClassic()).toEqual(legacyHover);
    expect(hovered.designLanguageLight).toEqual(legacyHover);
    expect(hovered.designLanguageDark).toEqual(legacyHover);
    expect(hovered.defaultLookLight).toEqual(hover);
    expect(hovered.defaultLookDark).toEqual(hover);
  },
};

export const HostlessOutlineMetrics: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => <Pagination count={5} page={1} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const active = canvas.getByRole('button', { name: 'page 1' });
    const inactive = canvas.getByRole('button', { name: 'Go to page 2' });
    active.style.transition = 'none';
    await browserEvents.tab();
    active.focus();
    expect(active.matches(':focus-visible')).toBe(true);
    const computed = readPresetStyles(() => {
      const current = getComputedStyle(active);
      return {
        fill: current.backgroundColor,
        border: current.borderTopColor,
        ring: [current.outlineStyle, current.outlineWidth, current.outlineColor],
        activeWeight: current.fontWeight,
        inactiveWeight: getComputedStyle(inactive).fontWeight,
        families: [current.fontFamily, getComputedStyle(inactive).fontFamily],
      };
    });
    expect(computed.designLanguageLight.activeWeight).toBe('400');
    expect(computed.designLanguageDark.ring.slice(0, 2)).toEqual(['none', '0px']);
    const { families: lightFonts, ...light } = computed.defaultLookLight;
    const { families: darkFonts, ...dark } = computed.defaultLookDark;
    expect(light).toEqual({
      fill: 'oklch(1 0 0)', border: 'oklch(0.922 0 0)', ring: ['solid', '3px', 'oklch(0.708 0 0 / 0.5)'],
      activeWeight: '500', inactiveWeight: '500',
    });
    expect(dark).toEqual({
      fill: 'oklch(1 0 0 / 0.045)', border: 'oklch(1 0 0 / 0.15)', ring: ['solid', '3px', 'oklch(0.556 0 0 / 0.5)'],
      activeWeight: '500', inactiveWeight: '500',
    });
    for (const font of [...lightFonts, ...darkFonts]) expect(font).toBe('ui-sans-serif, system-ui, sans-serif');
  },
};

export const EllipsisDoesNotPaintOnHover: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div style={{ '--fn-bg-hov-n-gl': '#fbddce' } as React.CSSProperties}>
      <Pagination count={12} page={1} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const ellipsis = canvasElement.querySelector<HTMLElement>('[data-slot="pagination-ellipsis"]')!;
    await browserEvents.hover(ellipsis);
    expect(ellipsis.matches(':hover')).toBe(true);
    const read = () => getComputedStyle(ellipsis).backgroundColor;
    const { defaultLookLight, defaultLookDark } = readPresetStyles(read);
    expect.soft(defaultLookLight).toBe('rgba(0, 0, 0, 0)');
    expect.soft(defaultLookDark).toBe('rgba(0, 0, 0, 0)');
    const page = within(canvasElement).getByRole('button', { name: 'Go to page 2' });
    page.style.transition = 'none';
    await browserEvents.hover(page);
    const active = readPresetStyles(() => getComputedStyle(page).backgroundColor);
    expect(active.defaultLookLight).toBe('rgb(251, 221, 206)');
    expect(active.defaultLookDark).toBe('rgb(251, 221, 206)');
  },
};

export const DefaultNumeralDensity: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <VanguardThemeProvider config={{ preset: 'default' }}>
      <style>{`@layer vanguard.config {
        .pagination-restore-config { --vgk-pagination-numeral-font-size: 16px; }
        .pagination-small-restore-config { --vgk-pagination-small-numeral-font-size: 16px; }
      }`}</style>
      <Pagination count={12} page={6} showFirstButton showLastButton testId="compact-pagination" />
      <div className="pagination-restore-config">
        <Pagination count={12} page={6} showFirstButton showLastButton testId="restored-pagination" />
      </div>
      <Pagination count={12} page={6} shape="rounded" size="small" testId="small-pagination" />
      <div className="pagination-small-restore-config">
        <Pagination count={12} page={6} shape="rounded" size="small" testId="restored-small-pagination" />
      </div>
      <Pagination count={12} page={6} size="large" testId="large-pagination" />
    </VanguardThemeProvider>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const measure = (id: string) => {
      const nav = canvas.getByTestId(id);
      const active = within(nav).getByRole('button', { name: 'page 6' });
      const adjacent = within(nav).getByRole('button', { name: 'Go to page 7' });
      const centreY = (element: Element) => {
        const { top, height } = element.getBoundingClientRect();
        return top + height / 2;
      };
      return {
        numerals: [active, adjacent].map((page) => getComputedStyle(page).fontSize),
        itemHeight: active.getBoundingClientRect().height,
        ellipses: [...nav.querySelectorAll('[data-slot="pagination-ellipsis"]')].map((ellipsis) => ({
          fontSize: getComputedStyle(ellipsis).fontSize,
          offset: centreY(ellipsis) - centreY(active),
        })),
        arrows: [...nav.querySelectorAll('.MuiPaginationItem-icon')].map((icon) => ({
          fontSize: getComputedStyle(icon).fontSize,
          offset: centreY(icon) - centreY(active),
        })),
      };
    };
    const results = readPresetStyles(() => ({
      compact: measure('compact-pagination'),
      restored: measure('restored-pagination'),
      small: measure('small-pagination'),
      restoredSmall: measure('restored-small-pagination'),
      large: measure('large-pagination'),
    }));
    const body = canvasElement.ownerDocument.body;
    const previousLook = body.getAttribute('data-design-language');
    body.removeAttribute('data-design-language');
    try {
      expect(measure('compact-pagination').numerals).toEqual(['16px', '16px']);
      expect(measure('small-pagination').numerals).toEqual(['16px', '16px']);
    } finally {
      if (previousLook !== null) body.setAttribute('data-design-language', previousLook);
    }
    for (const { compact, small } of [results.designLanguageLight, results.designLanguageDark]) {
      expect(compact.numerals).toEqual(['16px', '16px']);
      expect(small.numerals).toEqual(['16px', '16px']);
    }
    for (const { compact, restored, small, restoredSmall, large } of [results.defaultLookLight, results.defaultLookDark]) {
      expect(compact.numerals).toEqual(['14px', '14px']);
      expect(restored.numerals).toEqual(['16px', '16px']);
      expect(compact.itemHeight).toBe(36);
      expect(small.numerals).toEqual(['13px', '13px']);
      expect(restoredSmall.numerals).toEqual(['16px', '16px']);
      expect(restoredSmall.ellipses).toEqual(small.ellipses);
      expect(restoredSmall.arrows).toEqual(small.arrows);
      expect(large.numerals.map(Number.parseFloat)).toEqual([expect.closeTo(120 / 7, 3), expect.closeTo(120 / 7, 3)]);
      expect(compact.ellipses).toHaveLength(2);
      expect(compact.arrows).toHaveLength(4);
      expect(compact.ellipses).toEqual(restored.ellipses);
      expect(compact.arrows).toEqual(restored.arrows);
      for (const { offset } of [...compact.ellipses, ...compact.arrows]) expect(offset).toBeCloseTo(0, 0);
    }
  },
};
