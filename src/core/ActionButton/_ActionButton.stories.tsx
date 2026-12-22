import React from 'react';
import { Button, ButtonTypes, ButtonTextColors } from '@vanguard/Button/Button';
import { expectActionContrast, expectActionFocusShadow } from '@test-utils/storybook-action-contrast';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { userEvent as browserInput } from '@test-utils/storybook-browser-events';
import { expect, within } from 'storybook/test';

import { SbDecorator } from "@test-utils/get-storybook-decorator";
import { ActionButton } from "./ActionButton";
import { Story } from "./stories/_ActionButton.default";
import { Default as _Default } from "./stories/Default.story";
import { WithText as _WithText } from "./stories/WithText.story";
import { WithCustomIcon as _WithCustomIcon } from "./stories/WithCustomIcon.story";
import { Disabled as _Disabled } from "./stories/Disabled.story";

export const Default: Story = { ..._Default };
export const WithText: Story = { ..._WithText };
export const WithCustomIcon: Story = { ..._WithCustomIcon };
export const Disabled: Story = { ..._Disabled };

export default {
  ...SbDecorator({
    title: "Vanguard/ActionButton",
    component: ActionButton,
  }),
};

export const HostlessActionPaint: Story = {
  ...WithText,
  beforeEach: withoutStorybookTheme,
  play: async ({ canvasElement }) => {
    const button = within(canvasElement).getByRole('button', { name: 'Add Item' });
    const label = within(button).getByText('Add Item');
    button.style.transition = 'none';
    await browserInput.unhover(button);
    const read = () => ({
      fill: getComputedStyle(button).backgroundColor,
      ink: getComputedStyle(button).color,
      shadow: getComputedStyle(button).boxShadow,
      decoration: getComputedStyle(label).textDecorationLine,
    });
    const rest = readPresetStyles(read);
    await browserInput.hover(button);
    const hover = readPresetStyles(read);
    for (const scheme of ['defaultLookLight', 'defaultLookDark'] as const) {
      expect(rest[scheme].fill).toBe('rgba(0, 0, 0, 0)');
      expect(hover[scheme].fill).toBe(rest[scheme].fill);
      expect(hover[scheme].ink).toBe(rest[scheme].ink);
      expect(hover[scheme].shadow).toBe(rest[scheme].shadow);
      expect(hover[scheme].decoration).toBe('underline');
      expect(hover[scheme].ink).not.toBe(hover[scheme].fill);
    }
  },
};

export const InteractionContrast: Story = {
  ...WithText,
  beforeEach: withoutStorybookTheme,
  play: async ({ canvasElement }) => {
    const button = within(canvasElement).getByRole('button', { name: 'Add Item' });
    const label = within(button).getByText('Add Item');
    await expectActionContrast(canvasElement, button, label);
  },
};

export const ExplicitHoverInk: Story = {
  ...WithText,
  args: { ...WithText.args, hoverColor: 'rgb(18, 52, 86)' },
  beforeEach: withoutStorybookTheme,
  play: async ({ canvasElement }) => {
    const button = within(canvasElement).getByRole('button', { name: 'Add Item' });
    const label = within(button).getByText('Add Item');
    await browserInput.hover(button);
    const paint = readPresetStyles(() => getComputedStyle(label).color);
    expect(paint.defaultLookLight).toBe('rgb(18, 52, 86)');
    expect(paint.defaultLookDark).toBe('rgb(18, 52, 86)');
  },
};

export const OppositeSurfaceContrast: Story = {
  ...WithText,
  beforeEach: withoutStorybookTheme,
  render: (args) => (
    <div data-testid="local-surface">
      <ActionButton {...args} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const surface = within(canvasElement).getByTestId('local-surface');
    const button = within(surface).getByRole('button', { name: 'Add Item' });
    await expectActionContrast(surface, button, within(button).getByText('Add Item'), { localSurface: 'opposite' });
  },
};

export const ExplicitAdoInk: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div style={{ '--agent-base': '#793d98' } as React.CSSProperties}>
      <ActionButton textColor={ButtonTextColors.ado}>Ado action</ActionButton>
      <Button type={ButtonTypes.default} textColor={ButtonTextColors.ado}>Reference Ado action</Button>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const action = canvas.getByRole('button', { name: 'Ado action' });
    const reference = canvas.getByRole('button', { name: 'Reference Ado action' });
    const readInk = (button: HTMLElement) => readPresetStyles(
      () => getComputedStyle(button.querySelector('[data-slot="text"]')!).color,
    );
    await browserInput.hover(reference);
    const expected = readInk(reference);
    await browserInput.hover(action);
    const actual = readInk(action);
    expect(actual.defaultLookLight).toBe(expected.defaultLookLight);
    expect(actual.defaultLookDark).toBe(expected.defaultLookDark);
  },
};

export const NearThresholdContrast: Story = {
  ...OppositeSurfaceContrast,
  play: async ({ canvasElement }) => {
    const surface = within(canvasElement).getByTestId('local-surface');
    const button = within(surface).getByRole('button', { name: 'Add Item' });
    await expectActionContrast(surface, button, within(button).getByText('Add Item'), { localSurface: 'nearThreshold' });
  },
};

export const HostFocusShadow: Story = {
  ...OppositeSurfaceContrast,
  play: async ({ canvasElement }) => {
    const surface = within(canvasElement).getByTestId('local-surface');
    const button = within(surface).getByRole('button', { name: 'Add Item' });
    await expectActionFocusShadow(surface, button);
  },
};
