import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, userEvent, waitFor, within } from 'storybook/test';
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
    expect(styles.defaultLookLight).toEqual(compact);
    expect(styles.defaultLookDark).toEqual(compact);
    const palette = readPresetStyles(() => {
      const css = getComputedStyle(surface);
      return [css.backgroundColor, css.color];
    });
    expect(palette.defaultLookLight).toEqual(['oklch(0.145 0 0)', 'oklch(1 0 0)']);
    expect(palette.defaultLookDark).toEqual(['oklch(0.985 0 0)', 'oklch(0.145 0 0)']);
  },
});

export const DarkPopoverTooltip = tooltipInsets(false);
export const TooltipParts = tooltipInsets(true);

export const TooltipArrow: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <Tooltip.Root open>
      <Tooltip.Trigger>Details</Tooltip.Trigger>
      <Tooltip.Popup>More details<Tooltip.Arrow /></Tooltip.Popup>
    </Tooltip.Root>
  ),
  play: async () => {
    const popper = await within(document.body).findByRole('tooltip');
    const surface = popper.querySelector<HTMLElement>('[data-slot=tooltip]')!;
    const arrow = surface.querySelector('[data-slot=tooltip-arrow]')!;
    await waitFor(() => expect(arrow).toBeVisible());
    const readPaint = () => [
      getComputedStyle(surface).backgroundColor,
      getComputedStyle(arrow, '::before').backgroundColor,
    ];
    const paint = readPresetStyles(readPaint);
    const legacy = ['rgba(97, 97, 97, 0.92)', 'rgba(97, 97, 97, 0.9)'];
    expect(paint.designLanguageLight).toEqual(legacy);
    expect(paint.designLanguageDark).toEqual(legacy);
    expect.soft(paint.defaultLookLight).toEqual(['oklch(0.145 0 0)', 'oklch(0.145 0 0)']);
    expect.soft(paint.defaultLookDark).toEqual(['oklch(0.985 0 0)', 'oklch(0.985 0 0)']);

    const hostSurface = 'rgb(64, 83, 105)';
    popper.style.setProperty('--fn-bg-dark', hostSurface);
    try {
      const brand = readPresetStyles(readPaint);
      expect.soft(brand.defaultLookLight).toEqual([hostSurface, hostSurface]);
      expect(brand.defaultLookDark).toEqual([hostSurface, hostSurface]);
    } finally {
      popper.style.removeProperty('--fn-bg-dark');
    }
  },
};
