import { SpendingForecastSection, SpendingForecastSectionProps } from "./SpendingForecastSection";
import React from "react";
import { SbDecorator } from "@test-utils/get-storybook-decorator";
import type { StoryObj } from "@storybook/react";
import { readPresetStyles, withoutStorybookTheme } from "@test-utils/storybook-preset-styles";
import { expect } from "storybook/test";
import styles from "./SpendingForecastSection.module.scss";

export default {
  ...SbDecorator({
    title: "BuildingBlocks/SpendingForecastSection",
    component: SpendingForecastSection,
  }),
};

export const SpendingForecastSectionStory = (props: SpendingForecastSectionProps) => {
  const { budgetSelected = 5 } = props;
  return (
    <div>
      <SpendingForecastSection {...props} budgetSelected={budgetSelected} />
    </div>
  );
};

export const HostlessForecastBorder: StoryObj<typeof SpendingForecastSection> = {
  args: { budgetSelected: 5 },
  beforeEach: withoutStorybookTheme,
  play: ({ canvasElement }) => {
    const forecast = canvasElement.querySelector(`.${styles.spendingForecastContainer}`)!;
    const paint = readPresetStyles(() => {
      const css = getComputedStyle(forecast);
      return [css.borderTopWidth, css.borderTopColor];
    });
    expect.soft(paint.defaultLookLight).toEqual(["1px", "oklch(0.922 0 0)"]);
    expect(paint.defaultLookDark).toEqual(["1px", "oklch(1 0 0 / 0.1)"]);
  },
};
