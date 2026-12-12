import { expectActionContrast } from '@test-utils/storybook-action-contrast';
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
    button.style.transition = 'none';
    await browserInput.unhover(button);
    const read = () => ({
      fill: getComputedStyle(button).backgroundColor,
      ink: getComputedStyle(button).color,
    });
    const rest = readPresetStyles(read);
    await browserInput.hover(button);
    const hover = readPresetStyles(read);
    for (const scheme of ['shadcnLight', 'shadcnDark'] as const) {
      expect(rest[scheme].fill).not.toBe('rgba(0, 0, 0, 0)');
      expect(hover[scheme].fill).not.toBe('rgba(0, 0, 0, 0)');
      expect(hover[scheme].fill).not.toBe(rest[scheme].fill);
      expect(hover[scheme].ink).not.toBe(hover[scheme].fill);
    }
    expect(rest.shadcnLight.fill).not.toBe(rest.shadcnDark.fill);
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
    expect(paint.shadcnLight).toBe('rgb(18, 52, 86)');
    expect(paint.shadcnDark).toBe('rgb(18, 52, 86)');
  },
};
