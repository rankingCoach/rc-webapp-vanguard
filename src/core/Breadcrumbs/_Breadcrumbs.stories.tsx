import { readPresetStyles, withoutStorybookTheme } from "@test-utils/storybook-preset-styles";
import { userEvent } from "@test-utils/storybook-browser-events";
import type { StoryObj } from "@storybook/react";
import { SbDecorator } from "@test-utils/get-storybook-decorator";
import React from "react";
import { expect, within } from "storybook/test";

import { Text } from "../Text/Text";
import { VanguardThemeProvider } from "../VanguardThemeProvider/VanguardThemeProvider";
import { Breadcrumbs } from "./Breadcrumbs";

type Story = StoryObj<typeof Breadcrumbs>;

export const Default: Story = {
  render: () => (
    <Breadcrumbs separator="→">
      <a href="#home">Home</a>
      <a href="#admin">Admin</a>
      <Text translate={false}>Users</Text>
    </Breadcrumbs>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("navigation", { name: "breadcrumb" })).toBeInTheDocument();
    await expect(canvas.getAllByText("→")).toHaveLength(2);
  },
};

export const Collapsed: Story = {
  render: () => (
    <Breadcrumbs maxItems={3}>
      <a href="#1">One</a>
      <a href="#2">Two</a>
      <a href="#3">Three</a>
      <a href="#4">Four</a>
      <Text translate={false}>Five</Text>
    </Breadcrumbs>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByText("Three")).toBeNull();
  },
};

export default {
  ...SbDecorator({
    title: "Vanguard/Breadcrumbs",
    component: Breadcrumbs,
  }),
};

export const HostlessBreadcrumbInk: Story = {
  ...Default,
  beforeEach: withoutStorybookTheme,
  play: ({ canvasElement }) => {
    const breadcrumb = within(canvasElement).getByRole('navigation', { name: 'breadcrumb' });
    const ink = readPresetStyles(() => getComputedStyle(breadcrumb).color);
    expect(ink.defaultLookLight).toBe('oklch(0.556 0 0)');
    expect(ink.defaultLookDark).toBe('oklch(0.708 0 0)');
  },
};

export const HostlessLinkAndPagePaint: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <Breadcrumbs aria-label="Plain path">
        <a href="#home">Home</a>
        <a href="#admin">Admin</a>
        <span aria-current="page">Current page</span>
      </Breadcrumbs>
      <Breadcrumbs aria-label="Text path">
        <a href="#settings">Settings</a>
        <Text translate={false}>Text page</Text>
      </Breadcrumbs>
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trail = canvas.getByRole('navigation', { name: 'Plain path' });
    const home = within(trail).getByRole('link', { name: 'Home' });
    const current = within(trail).getByText('Current page');
    const textPage = canvas.getByText('Text page');
    const readInk = () => readPresetStyles(() => {
      const css = getComputedStyle(home);
      const nav = getComputedStyle(trail);
      return {
        link: [css.color, css.textDecorationLine],
        current: [getComputedStyle(current).color, getComputedStyle(textPage).color],
        type: [nav.fontSize, nav.lineHeight],
      };
    });
    const paint = readInk();
    expect.soft(paint.defaultLookLight).toEqual({
      link: ['oklch(0.556 0 0)', 'none'], current: ['oklch(0.145 0 0)', 'oklch(0.145 0 0)'], type: ['14px', '20px'],
    });
    expect.soft(paint.defaultLookDark).toEqual({
      link: ['oklch(0.708 0 0)', 'none'], current: ['oklch(0.985 0 0)', 'oklch(0.985 0 0)'], type: ['14px', '20px'],
    });

    await userEvent.hover(home);
    const hover = readInk();
    expect.soft(hover.defaultLookLight.link).toEqual(['oklch(0.145 0 0)', 'none']);
    expect.soft(hover.defaultLookDark.link).toEqual(['oklch(0.985 0 0)', 'none']);

    trail.style.setProperty('--fn-fg-light', 'rgb(81, 92, 103)');
    trail.style.setProperty('--fn-fg', 'rgb(28, 39, 50)');
    try {
      const brandHover = readInk();
      expect.soft(brandHover.defaultLookLight.link[0]).toBe('rgb(28, 39, 50)');
      expect.soft(brandHover.defaultLookDark.current[0]).toBe('rgb(28, 39, 50)');
      await userEvent.unhover(home);
      const brandRest = readInk();
      expect.soft(brandRest.defaultLookLight.link[0]).toBe('rgb(81, 92, 103)');
      expect(brandRest.defaultLookDark.link[0]).toBe('rgb(81, 92, 103)');
    } finally {
      trail.style.removeProperty('--fn-fg-light');
      trail.style.removeProperty('--fn-fg');
    }
  },
};

export const DefaultSeparatorShape: Story = {
  beforeEach: () => {
    const restoreTheme = withoutStorybookTheme();
    const previousLook = document.body.getAttribute('data-design-language');
    document.body.setAttribute('data-design-language', 'default');
    return () => {
      if (previousLook === null) document.body.removeAttribute('data-design-language');
      else document.body.setAttribute('data-design-language', previousLook);
      restoreTheme();
    };
  },
  render: () => (
    <VanguardThemeProvider config={{ preset: 'default' }}>
      <Breadcrumbs aria-label="Default separator">
        <a href="#home">Home</a>
        <span aria-current="page">Settings</span>
      </Breadcrumbs>
      <Breadcrumbs separator="/" aria-label="Custom slash">
        <a href="#home">Home</a>
        <span aria-current="page">Settings</span>
      </Breadcrumbs>
      <Breadcrumbs separator={null} aria-label="Empty custom separator">
        <a href="#home">Home</a>
        <span aria-current="page">Settings</span>
      </Breadcrumbs>
    </VanguardThemeProvider>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const separator = (name: string) => canvas.getByRole('navigation', { name }).querySelector<HTMLElement>('[data-slot=breadcrumbs-separator]')!;
    const read = (element: HTMLElement) => {
      const css = getComputedStyle(element);
      return [element.textContent, element.getBoundingClientRect().width, css.marginInlineStart, css.marginInlineEnd];
    };
    const stock = separator('Default separator');
    const supplied = separator('Custom slash');
    const shape = readPresetStyles(() => read(stock));
    const custom = readPresetStyles(() => read(supplied));
    expect(stock).toHaveAttribute('aria-hidden', 'true');
    expect(separator('Empty custom separator')).toBeEmptyDOMElement();
    expect(custom.defaultLookLight[0]).toBe('/');
    expect(custom.defaultLookDark.slice(2)).toEqual(['8px', '8px']);
    expect.soft(shape.defaultLookLight).toEqual(['', 14, '10px', '10px']);
    expect(shape.defaultLookDark).toEqual(['', 14, '10px', '10px']);

    stock.style.setProperty('--vgk-breadcrumbs-separator-gap', '8px');
    try {
      expect(readPresetStyles(() => read(stock)).defaultLookDark).toEqual(['', 14, '8px', '8px']);
    } finally {
      stock.style.removeProperty('--vgk-breadcrumbs-separator-gap');
    }

    const glyph = stock.querySelector('svg');
    expect(glyph).toHaveAttribute('focusable', 'false');
    expect(glyph).toHaveAttribute('fill', 'currentColor');
    const first = within(canvas.getByRole('navigation', { name: 'Default separator' })).getByRole('link', { name: 'Home' });
    const next = within(canvas.getByRole('navigation', { name: 'Custom slash' })).getByRole('link', { name: 'Home' });
    first.focus();
    await userEvent.tab();
    expect(next).toHaveFocus();
  },
};

export const RightToLeftSeparator: Story = {
  beforeEach: DefaultSeparatorShape.beforeEach,
  render: () => (
    <VanguardThemeProvider config={{ preset: 'default' }}>
      <div dir="rtl">
        <Breadcrumbs aria-label="RTL path">
          <a href="#home">Home</a>
          <span aria-current="page">Settings</span>
        </Breadcrumbs>
        <div dir="ltr">
          <Breadcrumbs aria-label="Nested LTR path">
            <a href="#home">Home</a>
            <span aria-current="page">Settings</span>
          </Breadcrumbs>
        </div>
        <Breadcrumbs
          aria-label="Custom RTL path"
          separator={<svg width={14} height={14} viewBox="0 0 24 24"><path d="M4 4 20 12 4 20Z" /></svg>}
        >
          <a href="#home">Home</a>
          <span aria-current="page">Settings</span>
        </Breadcrumbs>
      </div>
    </VanguardThemeProvider>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const screenDirection = (name: string) => {
      const glyph = canvas.getByRole('navigation', { name }).querySelector<SVGSVGElement>('[data-slot=breadcrumbs-separator] > svg')!;
      const transform = glyph.getScreenCTM()!;
      const origin = new DOMPoint(12, 12).matrixTransform(transform);
      const rightEdge = new DOMPoint(16, 12).matrixTransform(transform);
      return rightEdge.x < origin.x ? 'left' : 'right';
    };
    expect(screenDirection('Nested LTR path')).toBe('right');
    expect(screenDirection('Custom RTL path')).toBe('right');
    expect(screenDirection('RTL path')).toBe('left');
  },
};
