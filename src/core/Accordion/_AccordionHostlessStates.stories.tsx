import type { Meta, StoryObj } from '@storybook/react-vite';
import { IconSize } from '@vanguard/Icon/Icon';
import { userEvent } from '@test-utils/storybook-browser-events';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, fn, waitFor, within } from 'storybook/test';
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
    expect.soft([surface.defaultLookLight, surface.defaultLookDark]).toEqual(['oklch(1 0 0)', 'oklch(0.145 0 0)']);

    await userEvent.hover(summary);
    expect(summary.matches(':hover')).toBe(true);
    const hover = readPresetStyles(() => getComputedStyle(summary).textDecorationLine);
    expect.soft(hover.designLanguageLight).toBe('none');
    expect.soft(hover.designLanguageDark).toBe('none');
    expect.soft(hover.defaultLookLight).toBe('underline');
    expect.soft(hover.defaultLookDark).toBe('underline');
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
    expect.soft(focus.defaultLookLight).toEqual([
      'rgba(0, 0, 0, 0)', 'oklch(0.708 0 0 / 0.5) 0px 0px 0px 3px', 'solid', '2px',
    ]);
    expect.soft(focus.defaultLookDark).toEqual([
      'rgba(0, 0, 0, 0)', 'oklch(0.556 0 0 / 0.5) 0px 0px 0px 3px', 'solid', '2px',
    ]);

    const hostSurface = 'rgb(65, 77, 89)';
    canvasElement.style.setProperty('--fn-bg', hostSurface);
    try {
      const brand = readPresetStyles(() => getComputedStyle(panel).backgroundColor);
      expect.soft(brand.defaultLookLight).toBe(hostSurface);
      expect(brand.defaultLookDark).toBe(hostSurface);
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

export const SummaryShape: Story = {
  args: { accordionId: 'shape-summary', summaryChildren: 'Settings', detailsChildren: 'More settings', variant: 'outlined' },
  beforeEach: withoutStorybookTheme,
  render: (args) => (
    <>
      <Accordion {...args} />
      <Accordion {...args} accordionId="expanded-summary" summaryChildren="Expanded settings" expanded />
      <Accordion {...args} accordionId="large-icon-summary" summaryChildren="Large icon" iconSize={IconSize.large} />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const summary = canvas.getByRole('button', { name: 'Settings' });
    const expanded = canvas.getByRole('button', { name: 'Expanded settings' });
    const customIcon = canvas.getByRole('button', { name: 'Large icon' });
    await waitFor(() => {
      for (const button of [summary, expanded, customIcon]) expect(button.querySelector('svg')).toBeInTheDocument();
    });
    const measure = (button: HTMLElement) => {
      button.style.transition = 'none';
      const text = button.querySelector<HTMLElement>('[data-slot=accordion-summary-content]')!;
      text.style.transition = 'none';
      const buttonStyle = getComputedStyle(button);
      const textStyle = getComputedStyle(text);
      return {
        height: button.getBoundingClientRect().height,
        inset: buttonStyle.paddingBlockStart,
        radius: buttonStyle.borderRadius,
        margin: textStyle.marginBlockStart,
        type: [textStyle.fontSize, textStyle.lineHeight, textStyle.fontWeight],
        icon: button.querySelector('svg')!.getBoundingClientRect().width,
      };
    };
    const shape = readPresetStyles(() => measure(summary));
    const expandedShape = readPresetStyles(() => measure(expanded));
    const customGlyph = readPresetStyles(() => customIcon.querySelector('svg')!.getBoundingClientRect().width);
    const legacy = { height: 48, inset: '0px', radius: '0px', margin: '12px', type: ['13.3333px', 'normal', '400'], icon: 24 };
    expect(shape.designLanguageLight).toEqual(legacy);
    expect(shape.designLanguageDark).toEqual(legacy);
    expect(expandedShape.designLanguageLight.height).toBe(64);
    const previousLook = document.body.getAttribute('data-design-language');
    document.body.removeAttribute('data-design-language');
    try {
      expect(measure(summary)).toEqual(legacy);
      expect(measure(expanded).height).toBe(64);
    } finally {
      if (previousLook !== null) document.body.setAttribute('data-design-language', previousLook);
    }
    expect(customGlyph.defaultLookLight).toBe(24);
    const compact = { height: 52, inset: '16px', radius: '8px', margin: '0px', type: ['14px', '20px', '500'], icon: 16 };
    expect.soft(shape.defaultLookLight).toEqual(compact);
    expect.soft(shape.defaultLookDark).toEqual(compact);
    expect(expandedShape.defaultLookDark).toEqual(compact);

    const restore = {
      '--vgk-accordion-summary-padding-block': '0px',
      '--vgk-accordion-summary-radius': '0px',
      '--vgk-accordion-summary-font-size': '13.3333px',
      '--vgk-accordion-summary-line-height': 'normal',
      '--vgk-accordion-summary-font-weight': '400',
      '--vgk-accordion-summary-content-margin-block': '12px',
      '--vgk-accordion-summary-expanded-min-height': '64px',
      '--vgk-accordion-summary-expanded-content-margin-block': '20px',
      '--vgk-accordion-summary-icon-size': '24px',
    };
    for (const [name, value] of Object.entries(restore)) canvasElement.style.setProperty(name, value);
    try {
      expect(readPresetStyles(() => measure(summary)).defaultLookLight).toEqual(legacy);
      expect(readPresetStyles(() => measure(expanded)).defaultLookDark).toEqual(expandedShape.designLanguageDark);
    } finally {
      for (const name of Object.keys(restore)) canvasElement.style.removeProperty(name);
    }
  },
};
