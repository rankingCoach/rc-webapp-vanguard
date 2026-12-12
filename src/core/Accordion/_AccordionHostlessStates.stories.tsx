import type { Meta, StoryObj } from '@storybook/react-vite';
import { userEvent } from '@test-utils/storybook-browser-events';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, fn, within } from 'storybook/test';
import { Accordion } from './Accordion';

const meta = { title: 'Vanguard/Accordion/Hostless states', component: Accordion } satisfies Meta<typeof Accordion>;
export default meta;
type Story = StoryObj<typeof meta>;

export const SummaryPaint: Story = {
  args: { accordionId: 'hostless-accordion', summaryChildren: 'Settings', detailsChildren: 'More settings', variant: 'outlined' },
  beforeEach: withoutStorybookTheme,
  render: (args) => <Accordion {...args} />,
  play: async ({ canvasElement }) => {
    const summary = within(canvasElement).getByRole('button', { name: 'Settings' });
    summary.style.transition = 'none';
    const panel = summary.closest<HTMLElement>('[data-slot=accordion]')!;
    const surface = readPresetStyles(() => getComputedStyle(panel).backgroundColor);
    expect.soft(surface.designLanguageLight).toBe('rgb(255, 255, 255)');
    expect.soft(surface.designLanguageDark).toBe('rgb(255, 255, 255)');
    expect.soft([surface.shadcnLight, surface.shadcnDark]).toEqual(['oklch(1 0 0)', 'oklch(0.145 0 0)']);

    await userEvent.hover(summary);
    expect(summary.matches(':hover')).toBe(true);
    const hover = readPresetStyles(() => getComputedStyle(summary).textDecorationLine);
    expect.soft(hover.designLanguageLight).toBe('none');
    expect.soft(hover.designLanguageDark).toBe('none');
    expect.soft(hover.shadcnLight).toBe('underline');
    expect.soft(hover.shadcnDark).toBe('underline');
    await userEvent.unhover(summary);
    await userEvent.tab();
    expect(summary).toHaveFocus();
    expect(summary.matches(':focus-visible')).toBe(true);

    const focus = readPresetStyles(() => {
      const css = getComputedStyle(summary);
      return [css.backgroundColor, css.boxShadow, css.outlineStyle, css.outlineWidth];
    });
    const legacy = ['rgba(0, 0, 0, 0.12)', 'none', 'none', '0px'];
    expect.soft(focus.designLanguageLight).toEqual(legacy);
    expect.soft(focus.designLanguageDark).toEqual(legacy);
    expect.soft(focus.shadcnLight).toEqual([
      'rgba(0, 0, 0, 0)', 'oklch(0.708 0 0 / 0.5) 0px 0px 0px 3px', 'solid', '2px',
    ]);
    expect.soft(focus.shadcnDark).toEqual([
      'rgba(0, 0, 0, 0)', 'oklch(0.556 0 0 / 0.5) 0px 0px 0px 3px', 'solid', '2px',
    ]);

    const hostSurface = 'rgb(65, 77, 89)';
    canvasElement.style.setProperty('--fn-bg', hostSurface);
    try {
      const brand = readPresetStyles(() => getComputedStyle(panel).backgroundColor);
      expect.soft(brand.shadcnLight).toBe(hostSurface);
      expect(brand.shadcnDark).toBe(hostSurface);
    } finally {
      canvasElement.style.removeProperty('--fn-bg');
    }
  },
};

export const DisabledInteraction: Story = {
  args: {
    accordionId: 'disabled-accordion',
    summaryChildren: 'Settings unavailable',
    detailsChildren: 'More settings',
    disabled: true,
    onExpandedChange: fn(),
  },
  play: async ({ canvasElement, args }) => {
    const summary = within(canvasElement).getByRole('button', { name: 'Settings unavailable' });
    summary.focus();
    await userEvent.keyboard('{Enter}');
    expect.soft(summary).toHaveAttribute('aria-expanded', 'false');
    await userEvent.keyboard(' ');
    expect.soft(summary).toHaveAttribute('aria-expanded', 'false');
    expect(args.onExpandedChange).not.toHaveBeenCalled();
  },
};
