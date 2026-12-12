import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, userEvent, within } from 'storybook/test';
import { Popover } from '../Popover/Popover';
import { Tooltip } from './Tooltip';

const meta = { title: 'Vanguard/Tooltip/Hostless insets' } satisfies Meta;
export default meta;
type Story = StoryObj;

const tooltipInsets = (parts: boolean): Story => ({
  beforeEach: withoutStorybookTheme,
  render: () => parts ? (
    <Tooltip.Root open>
      <Tooltip.Trigger>Details</Tooltip.Trigger>
      <Tooltip.Popup>More details</Tooltip.Popup>
    </Tooltip.Root>
  ) : (
    <Popover theme="dark" message="More details">
      <button>Details</button>
    </Popover>
  ),
  play: async ({ canvasElement }) => {
    if (!parts) await userEvent.hover(within(canvasElement).getByRole('button'));
    const popper = await within(document.body).findByRole('tooltip');
    const surface = popper.querySelector('.MuiTooltip-tooltip')!;
    expect(getComputedStyle(surface).getPropertyValue('--fn-bg-dark').trim()).toBe('');
    const styles = readPresetStyles(() => {
      const css = getComputedStyle(surface);
      return [css.padding, css.fontSize, css.lineHeight, css.fontWeight, css.borderTopWidth];
    });
    const legacy = [parts ? '4px 8px' : '8px 16px', '11px', 'normal', '500', '0px'];
    expect(styles.designLanguageLight).toEqual(legacy);
    expect(styles.designLanguageDark).toEqual(legacy);
    const compact = ['6px 12px', '12px', '16px', '400', '0px'];
    expect(styles.shadcnLight).toEqual(compact);
    expect(styles.shadcnDark).toEqual(compact);
    const palette = readPresetStyles(() => {
      const css = getComputedStyle(surface);
      return [css.backgroundColor, css.color];
    });
    expect(palette.shadcnLight).toEqual(['oklch(0.145 0 0)', 'oklch(1 0 0)']);
    expect(palette.shadcnDark).toEqual(['oklch(0.985 0 0)', 'oklch(0.145 0 0)']);
  },
});

export const DarkPopoverTooltip = tooltipInsets(false);
export const TooltipParts = tooltipInsets(true);
