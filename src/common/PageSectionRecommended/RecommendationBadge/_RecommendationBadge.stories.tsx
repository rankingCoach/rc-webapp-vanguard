import { RecommendationBadge, type RecommendationBadgeProps } from "./RecommendationBadge";
import React from "react";
import { SbDecorator } from "@test-utils/get-storybook-decorator";
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';
import styles from './RecommendationBadge.module.scss';

export default {
  ...SbDecorator({
  title: "BuildingBlocks/PageSectionRecommended/RecommendationBadge",
  component: RecommendationBadge,
}),
};

export const RecommendationBadgeStory = (props: RecommendationBadgeProps) => {
  return (
    <div style={{ padding: 100, position: "relative" }}>
      <RecommendationBadge {...props} />
    </div>
  );
};

export const HostlessRibbonPaint = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div data-testid="ribbon-paint" style={{ position: 'relative', padding: 100 }}>
      <RecommendationBadge title="Recommended" testId="ribbon" />
    </div>
  ),
  play: ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const wrapper = within(canvasElement).getByTestId('ribbon-paint');
    const canvas = within(wrapper);
    const badge = canvas.getByTestId('ribbon');
    const corner = badge.querySelector(`.${styles.corner}`)!;
    const label = canvas.getByText('Recommended');
    const read = () => [getComputedStyle(badge).backgroundColor, getComputedStyle(corner).borderRightColor, getComputedStyle(label).color];
    const paint = readPresetStyles(read);
    expect(paint.defaultLookLight).toEqual(['rgb(27, 161, 56)', 'rgb(19, 122, 42)', 'oklch(0.145 0 0)']);
    expect(paint.defaultLookDark).toEqual(['rgb(54, 195, 79)', 'rgb(54, 195, 79)', 'oklch(0.145 0 0)']);
    wrapper.style.setProperty('--s400', '#123456');
    wrapper.style.setProperty('--s500', '#234567');
    wrapper.style.setProperty('--fn-fg-on-dark', '#345678');
    const hosted = readPresetStyles(read);
    expect(hosted.defaultLookLight).toEqual(hosted.designLanguageLight);
    expect(hosted.defaultLookDark).toEqual(hosted.designLanguageDark);
  },
};
