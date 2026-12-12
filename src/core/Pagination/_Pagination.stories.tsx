import type { StoryObj } from "@storybook/react";
import { SbDecorator } from "@test-utils/get-storybook-decorator";
import { userEvent as browserEvents } from "@test-utils/storybook-browser-events";
import { readPresetStyles, withoutStorybookTheme } from "@test-utils/storybook-preset-styles";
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

export const PresetAppearance: Story = {
  render: () => (
    <div id="pagination-presets">
      <style>{'#pagination-presets button { transition: none }'}</style>
      <div style={{
        '--fn-bg-cta': 'initial',
        '--fn-bg-hov-n-gl': 'initial',
        '--fn-fg-cta': 'initial',
      } as CSSProperties}>
        <Pagination count={5} page={2} testId="pagination-clean" />
      </div>
      <div style={{ '--fn-bg-cta': '#123456' } as CSSProperties}>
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
    const shadcn = {
      active: ['36px', '36px', '8px', '1px', 'solid'],
      shadow: 'rgba(0, 0, 0, 0.05) 0px 1px 2px 0px',
      themedFill: 'rgb(18, 52, 86)',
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
      shadcnLight: {
        ...shadcn,
        fill: 'oklch(0.205 0 0)',
        border: 'oklch(0.922 0 0)',
        ghost: ['36px', '36px', '8px', 'oklch(0.97 0 0)'],
      },
      shadcnDark: {
        ...shadcn,
        fill: 'oklch(0.922 0 0)',
        border: 'oklch(1 0 0 / 0.1)',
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

export const HostlessPrimaryPaint: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <Pagination count={5} page={2} testId="hostless-pagination" />
      <div style={{ '--fn-bg-cta': '#123456', '--fn-fg-cta': '#abcdef' } as CSSProperties}>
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
    const reseller = ['rgb(18, 52, 86)', 'rgb(171, 205, 239)'];
    expect(readPresetStyles(read)).toEqual({
      designLanguageLight: [['rgba(0, 0, 0, 0)', 'rgb(0, 0, 0)'], reseller],
      designLanguageDark: [['rgba(0, 0, 0, 0)', 'rgb(255, 255, 255)'], reseller],
      shadcnLight: [['oklch(0.205 0 0)', 'oklch(0.985 0 0)'], reseller],
      shadcnDark: [['oklch(0.922 0 0)', 'oklch(0.205 0 0)'], reseller],
    });
  },
};
