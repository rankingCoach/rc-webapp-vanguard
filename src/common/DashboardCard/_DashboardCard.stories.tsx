import { DashboardCard, DashboardCardProps } from "./DashboardCard";
import React from "react";
import type { StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { HoverableCard } from "@common/HoverableCard/HoverableCard";
import { expectClassicPaint, readRenderedPresetStyles, withoutStorybookTheme } from "@test-utils/storybook-preset-styles";
import { FontWeights } from "@vanguard/Text/Text";
import { disableControls, SbDecorator } from "@test-utils/get-storybook-decorator";

export default {
  ...SbDecorator({
    title: "components/main/MainDashboard/DashboardCard",
    component: DashboardCard,
    extra: {
      ...disableControls([""]),
    },
  }),
};

const defaultProps: DashboardCardProps = {
  title: "Title",
  infoIconProps: {
    message: "InfoBox Description",
  },
  noPadding: false,
  children: <div>Content</div>,
};

export const DashboardCardStory = (props: DashboardCardProps) => {
  return (
    <div style={{ width: 500, height: 500 }}>
      <DashboardCard {...props}></DashboardCard>
    </div>
  );
};

/** The soft shadow, also on a flat card's neighbour: `flat` keeps none. */
export const Shadows: StoryObj<typeof DashboardCard> = {
  render: () => (
    <div style={{ display: "grid", gap: 24, maxWidth: 400 }}>
      <div data-testid="raised"><DashboardCard {...defaultProps} title="Local visibility compared to your competitors" /></div>
      <div data-testid="flat"><DashboardCard {...defaultProps} title="Flat" flat /></div>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const shadow = (name: string) => getComputedStyle(canvas.getByTestId(name).firstElementChild!).boxShadow;
    await expect(shadow("raised")).toContain("0px 4px 12px");
    await expect(shadow("flat")).toBe("none");
    await expectClassicPaint(canvas.getByTestId("raised"), "raised");
    await expectClassicPaint(canvas.getByTestId("flat"), "flat");
  },
};

export const CardTitleTypography: StoryObj<typeof DashboardCard> = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <DashboardCard title="Dashboard title" titleColor="#123456">Dashboard detail</DashboardCard>
      <HoverableCard title="Hoverable title" onClick={() => undefined}>Hoverable detail</HoverableCard>
      <HoverableCard title="Medium title" titleWeight={FontWeights.medium} onClick={() => undefined}>
        Explicit title weight
      </HoverableCard>
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const names = ['Dashboard title', 'Hoverable title', 'Medium title'];
    const read = () => names.map((name) => {
      const { fontSize, lineHeight, fontWeight, color } = getComputedStyle(canvas.getByText(name));
      return [fontSize, lineHeight, fontWeight, name === 'Dashboard title' ? color : null];
    });
    const legacy = [
      ['16px', '28px', '500', 'rgb(18, 52, 86)'],
      ['16px', '28px', '400', null],
      ['16px', '28px', '500', null],
    ];
    const defaultLook = [
      ['14px', '20px', '600', 'rgb(18, 52, 86)'],
      ['14px', '20px', '600', null],
      ['14px', '20px', '500', null],
    ];
    expect(await readRenderedPresetStyles(read)).toEqual({
      designLanguageLight: legacy, designLanguageDark: legacy,
      defaultLookLight: defaultLook, defaultLookDark: defaultLook,
    });
  },
};
