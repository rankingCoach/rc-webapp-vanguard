
import type { StoryObj } from "@storybook/react-vite";
import { TableFooter, TableFooterProps } from "./TableFooter";
import React from "react";
import {disableControls, SbDecorator} from "@test-utils/get-storybook-decorator";
import {mapStorybookActionToProps} from "@test-utils/map-storybook-action-to-props";
import {readPresetStyles, withoutStorybookTheme} from "@test-utils/storybook-preset-styles";
import {IconNames} from "@vanguard/Icon/IconNames";
import {expect, waitFor, within} from "storybook/test";
import {FooterAction} from "./FooterAction/FooterAction";

export default {
  ...SbDecorator({
  title: "Vanguard/Table/TableFooter",
  component: TableFooter,
    extra: {
    ...disableControls([""]),
  },
}),
};

/**
 * Default props of all the stories 
 * If the storybook user did not add anything this will be chosen 
 * */
const defaultProps: TableFooterProps = {
 
};


export const TableFooterStory = (props:TableFooterProps) => {
  
  /**
  * Here we can add story specific props
  * */
  const propsMock = mapStorybookActionToProps(props, {
    ...defaultProps,
  });

  return (
    <table >
        <TableFooter {...propsMock}>ImplementME</TableFooter>
    </table>
  );
};

export const FooterActionDebtPaint: StoryObj<typeof TableFooter> = {
  beforeEach: () => {
    const restoreTheme = withoutStorybookTheme();
    const previousLook = document.body.getAttribute("data-design-language");
    document.body.setAttribute("data-design-language", "default");
    return () => {
      if (previousLook === null) document.body.removeAttribute("data-design-language");
      else document.body.setAttribute("data-design-language", previousLook);
      restoreTheme();
    };
  },
  render: () => (
    <>
      <FooterAction label="Back" icon={IconNames.caretRight} position="left" disabled onClick={() => {}} />
      <FooterAction label="Next" icon={IconNames.caretLeft} position="right" onClick={() => {}} />
      <div style={{ "--brand-color": "#123456", "--n300": "#345678" } as React.CSSProperties}>
        <FooterAction label="Branded back" icon={IconNames.caretRight} position="left" disabled onClick={() => {}} />
        <FooterAction label="Branded next" icon={IconNames.caretLeft} position="right" onClick={() => {}} />
      </div>
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const labels = ["Back", "Next", "Branded back", "Branded next"].map((name) => canvas.getByText(name));
    const glyphs = () => labels.map((label) => label.closest('[data-slot="cta-with-icon"]')!.querySelector("svg path"));
    await waitFor(() => expect(glyphs().every(Boolean)).toBe(true));
    const paint = readPresetStyles(() =>
      glyphs().map((glyph, index) => [getComputedStyle(labels[index]).color, getComputedStyle(glyph!).fill]),
    );
    const paints = (...colors: string[]) => colors.map((color) => [color, color]);
    expect([paint.defaultLookLight, paint.defaultLookDark]).toEqual([
      paints("oklch(0.556 0 0)", "oklch(0.205 0 0)", "rgb(52, 86, 120)", "rgb(18, 52, 86)"),
      paints("oklch(0.708 0 0)", "oklch(0.922 0 0)", "rgb(52, 86, 120)", "rgb(18, 52, 86)"),
    ]);

    expect(getComputedStyle(labels[2].closest('[data-slot="cta-with-icon"]')!).getPropertyValue('--n300').trim()).toBe('#345678');
    expect(getComputedStyle(labels[3].closest('[data-slot="cta-with-icon"]')!).getPropertyValue('--brand-color').trim()).toBe('#123456');

    document.body.removeAttribute("data-design-language");
    await waitFor(() => expect(labels.slice(0, 2).map((label) => label.style.color)).toEqual([
      "var(--n300)", "var(--brand-color)",
    ]));
  },
};

