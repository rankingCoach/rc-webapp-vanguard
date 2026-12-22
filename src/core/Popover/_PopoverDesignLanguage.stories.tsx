import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, userEvent, within } from 'storybook/test';
import { Popover } from './Popover';

const meta = { title: 'Vanguard/Popover/Design Language', component: Popover } satisfies Meta<typeof Popover>;
export default meta;
type Story = StoryObj<typeof Popover>;

/** The controls inside a popover are the page's under the empty attribute; the default look tints them. */
export const CardGround: Story = {
  beforeEach: () => {
    document.body.setAttribute('data-design-language', '');
    return () => document.body.removeAttribute('data-design-language');
  },
  render: () => (
    <div style={{ padding: 80 }}>
      <Popover message="Account information">
        <button>Information</button>
      </Popover>
    </div>
  ),
  play: async ({ canvasElement }) => {
    await userEvent.hover(within(canvasElement).getByRole('button', { name: 'Information' }));
    const tooltip = await within(document.body).findByRole('tooltip');
    const read = (element: HTMLElement) => {
      const css = getComputedStyle(element);
      return ['--vgk-ground-control-fill', '--vgk-ground-control-shadow', '--button-muted-background-color'].map((name) =>
        css.getPropertyValue(name));
    };
    await expect(read(tooltip)).toEqual(read(document.body));

    document.body.setAttribute('data-design-language', 'default');
    await expect(getComputedStyle(tooltip).getPropertyValue('--vgk-ground-control-shadow').trim()).toBe('none');
  },
};

export const HostlessArrow: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div style={{ padding: 80 }}>
      <Popover theme="default" message="Account information" position="top">
        <button>Light information</button>
      </Popover>
    </div>
  ),
  play: async ({ canvasElement }) => {
    await userEvent.hover(within(canvasElement).getByRole('button', { name: 'Light information' }));
    const tooltip = await within(document.body).findByRole('tooltip');
    const panel = tooltip.querySelector('.MuiTooltip-tooltip')!;
    const arrow = tooltip.querySelector('.MuiTooltip-arrow')!;
    const styles = readPresetStyles(() => ({
      fill: getComputedStyle(panel).backgroundColor,
      tip: getComputedStyle(arrow).borderTopColor,
      edge: getComputedStyle(arrow).borderBottomColor,
      shadow: getComputedStyle(arrow).filter,
    }));
    for (const scheme of ['defaultLookLight', 'defaultLookDark'] as const) {
      expect.soft(styles[scheme].tip).toBe(styles[scheme].fill);
      expect.soft(styles[scheme].edge).toBe('rgba(0, 0, 0, 0)');
      expect(styles[scheme].shadow).toContain('drop-shadow(');
    }
  },
};

export const HostlessDescriptionInk: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div style={{ padding: 80 }}>
      <Popover theme="default" message="Account details" title="Account">
        <button>Account information</button>
      </Popover>
    </div>
  ),
  play: async ({ canvasElement }) => {
    await userEvent.hover(within(canvasElement).getByRole('button', { name: 'Account information' }));
    const popup = await within(document.body).findByRole('tooltip');
    const title = within(popup).getByText(/^Account$/);
    const description = within(popup).getByText(/^Account details$/);
    const readInk = () => [title, description].map((element) => getComputedStyle(element).color);
    const ink = readPresetStyles(readInk);
    expect.soft(ink.defaultLookLight).toEqual(['oklch(0.145 0 0)', 'oklch(0.556 0 0)']);
    expect.soft(ink.defaultLookDark).toEqual(['oklch(0.985 0 0)', 'oklch(0.708 0 0)']);

    const hostInk = 'rgb(65, 77, 89)';
    popup.style.setProperty('--fn-fg', hostInk);
    try {
      const brand = readPresetStyles(readInk);
      expect.soft(brand.defaultLookLight).toEqual([hostInk, hostInk]);
      expect(brand.defaultLookDark).toEqual([hostInk, hostInk]);
    } finally {
      popup.style.removeProperty('--fn-fg');
    }
  },
};
