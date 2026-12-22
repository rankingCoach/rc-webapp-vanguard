import type { Meta, StoryObj } from '@storybook/react-vite';
import { type CSSProperties, useState } from 'react';
import { expect, waitFor, within } from 'storybook/test';
import { expectClassicPaint, readPresetStyles, useLook, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { VANGUARD_TOKEN_KNOBS } from '../../vanguard-config/knobs.generated';
import { Tabs, type TabsProps } from './Tabs';
import styles from './Tabs.module.scss';
import { userEvent } from '@test-utils/storybook-browser-events';

const meta = {
  title: 'Vanguard/Tabs/Design Language',
  component: Tabs,
  args: { tabs: [{ label: 'Overview', value: 'overview' }, { label: 'Details', value: 'details' }], value: 'overview', theme: 'floating' },
} satisfies Meta<typeof Tabs>;
export default meta;
type Story = StoryObj<typeof meta>;

export const TabsDebtPaint: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => {
    const tabs = [
      { label: 'Error', value: 'error', hasError: true },
      { label: 'Other', value: 'other' },
    ];
    return (
      <>
        <div data-testid="highlight"><Tabs tabs={tabs} value="error" theme="highlight" /></div>
        <div data-testid="underline"><Tabs tabs={tabs} value="error" theme="underline" /></div>
        <div data-testid="overflow" style={{ width: 240 }}>
          <Tabs tabs={Array.from({ length: 10 }, (_, index) => ({ label: `Overflow ${index}` }))} />
        </div>
      </>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const highlight = within(canvas.getByTestId('highlight'));
    const underline = within(canvas.getByTestId('underline'));
    const error = highlight.getByRole('tab', { name: 'Error' });
    const selected = underline.getByRole('tab', { name: 'Error' });
    const hoverHighlight = highlight.getByRole('tab', { name: 'Other' });
    const hoverUnderline = underline.getByText('Other');
    const shadow = await waitFor(() => {
      const element = canvas.getByTestId('overflow').querySelector(`.${styles.scrollShadow}`);
      expect(element).not.toBeNull();
      return element!;
    });
    const probe = document.createElement('span');
    probe.style.boxShadow = '2px 0 4px 0 color(srgb 0 0 0 / 0.08), 8px 0 16px 4px color(srgb 0 0 0 / 0.05)';
    canvasElement.append(probe);
    const expectedShadow = getComputedStyle(probe).boxShadow;
    probe.remove();

    await userEvent.hover(hoverHighlight);
    const paint = readPresetStyles(() => ({
      error: [getComputedStyle(error).borderTopWidth, getComputedStyle(error).borderTopColor],
      selected: [
        getComputedStyle(selected).borderTopColor,
        getComputedStyle(selected).borderBottomColor,
        getComputedStyle(selected).borderBottomWidth,
      ],
      highlightHover: getComputedStyle(hoverHighlight).backgroundColor,
      scrollShadow: getComputedStyle(shadow).boxShadow,
    }));
    await userEvent.hover(hoverUnderline);
    const label = readPresetStyles(() => getComputedStyle(hoverUnderline).backgroundColor);
    const hoverFill = (color: string) => {
      const swatch = document.createElement('span');
      swatch.style.backgroundColor = `color-mix(in srgb, ${color} 15%, transparent)`;
      canvasElement.append(swatch);
      const background = getComputedStyle(swatch).backgroundColor;
      swatch.remove();
      return background;
    };

    expect({
      light: { ...paint.defaultLookLight, underlineHover: label.defaultLookLight },
      dark: { ...paint.defaultLookDark, underlineHover: label.defaultLookDark },
    }).toEqual({
      light: {
        error: ['1px', 'oklch(0.577 0.245 27.325)'],
        selected: ['oklch(0.205 0 0)', 'oklch(0.205 0 0)', '2px'],
        highlightHover: hoverFill('oklch(0.556 0 0)'),
        underlineHover: 'oklch(0.97 0 0)',
        scrollShadow: expectedShadow,
      },
      dark: {
        error: ['1px', 'oklch(0.704 0.191 22.216)'],
        selected: ['oklch(0.922 0 0)', 'oklch(0.922 0 0)', '2px'],
        highlightHover: hoverFill('oklch(0.708 0 0)'),
        underlineHover: 'oklch(0.269 0 0)',
        scrollShadow: expectedShadow,
      },
    });
  },
};

const FloatingBar = ({ name, ...props }: TabsProps & { name: string }) => {
  const [value, setValue] = useState(props.tabs[0].value);
  return (
    <div data-testid={name} style={{ marginBottom: 12 }}>
      <Tabs {...props} theme="floating" value={value} onValueChange={setValue} />
    </div>
  );
};

const indicatorOf = (bar: HTMLElement) =>
  waitFor(() => {
    const indicator = within(bar).getByRole('tablist').querySelector<HTMLElement>(':scope > [aria-hidden="true"]');
    expect(indicator).not.toBeNull();
    return indicator!;
  });

/** The indicator glides to the tab it marks; the bar is compared once it has stopped there. */
const indicatorStopsAt = async (bar: HTMLElement, tab: HTMLElement) => {
  const indicator = await indicatorOf(bar);
  await waitFor(() => {
    expect(indicator.getAnimations()).toHaveLength(0);
    expect(Math.abs(indicator.getBoundingClientRect().left - tab.getBoundingClientRect().left)).toBeLessThan(1);
    expect(Math.abs(indicator.getBoundingClientRect().width - tab.getBoundingClientRect().width)).toBeLessThan(1);
  });
};

/** Knobs that differed in the design language. Unset there, every reader falls back to the classic value. */
const selectionKnobs = ([
  'tabs.selectedFill', 'tabs.selectedInk', 'tabs.selectedBlend', 'tabs.selectedWeight', 'tabs.selectedFocusRingColor',
  'tabs.trackFill', 'tabs.trackShadow', 'tabs.trackBlur',
] as const).map((id) => VANGUARD_TOKEN_KNOBS[id]);

/** The empty attribute keeps the classic floating tabs: tray, selected tab, labels, focus ring and scroll buttons. */
export const ClassicFloating: Story = {
  beforeEach: useLook(''),
  render: ({ tabs }) => (
    <div className="classic-tabs-story">
      <style>
        {`.classic-tabs-story *, .classic-tabs-story *::before, .classic-tabs-story *::after {
          transition: none !important;
        }`}
      </style>
      <FloatingBar name="plain" tabs={tabs} />
      <FloatingBar name="icons" tabs={[
        { label: 'One icon', value: 'one', tabIcons: ['google'] },
        { label: 'Two icons', value: 'two', tabIcons: ['google', 'twitter'] },
      ]} />
      <FloatingBar name="error" tabs={[{ label: 'Error', value: 'error', hasError: true }, { label: 'Other', value: 'other' }]} />
      <FloatingBar name="node" tabs={[{ label: <b>Node</b>, value: 'node' }, { label: <b>Other node</b>, value: 'other' }]} />
      <FloatingBar
        name="overflow"
        style={{ maxWidth: 320 }}
        tabs={Array.from({ length: 10 }, (_, index) => ({ label: `Section ${index}`, value: index }))}
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const names = ['plain', 'icons', 'error', 'node', 'overflow'];
    const themed = getComputedStyle(document.body).getPropertyValue('--fn-shadow').trim() !== '';
    const plain = canvas.getByTestId('plain');
    const [first, second] = within(plain).getAllByRole('tab');
    const track = within(plain).getByRole('tablist').closest('[data-slot="tabs"]')!.firstElementChild as HTMLElement;

    const knobs = getComputedStyle(document.body);
    await expect(selectionKnobs.filter((knob) => knobs.getPropertyValue(knob) !== '')).toEqual([]);
    await expect(track).toHaveStyle({ padding: '2px', borderRadius: '26px', boxShadow: 'none', backdropFilter: 'none' });
    // The tray is the theme's shadow colour, so there is none without a host theme.
    await expect(getComputedStyle(track).backgroundColor === 'rgba(0, 0, 0, 0)').toBe(!themed);
    await expect(await indicatorOf(plain)).toHaveStyle({
      backgroundColor: 'rgba(255, 255, 255, 0.6)',
      mixBlendMode: 'plus-lighter',
      boxShadow: 'none',
    });
    await expect(first).toHaveStyle({ color: 'rgb(38, 51, 73)', fontWeight: '500' });
    await expect(canvas.getByText('Overview')).toHaveStyle({
      color: 'rgb(38, 51, 73)',
      fontWeight: '400',
      fontSize: '16px',
      lineHeight: '28px',
    });

    const next = await within(canvas.getByTestId('overflow')).findByRole('button', { name: 'Scroll to end' });
    await waitFor(() => expect(next.querySelector('svg')).not.toBeNull(), { timeout: 10_000 });
    // A web font that arrives late changes the label widths, and the indicators follow a moment later.
    await document.fonts.ready;
    for (const name of names) {
      const bar = canvas.getByTestId(name);
      await indicatorStopsAt(bar, within(bar).getAllByRole('tab')[0]);
    }
    for (const name of names) await expectClassicPaint(canvas.getByTestId(name), `${name} at rest`);

    for (const name of names) {
      const bar = canvas.getByTestId(name);
      const [selected, other] = within(bar).getAllByRole('tab');
      await userEvent.hover(other);
      await expect(other.matches(':hover'), name).toBe(true);
      await expectClassicPaint(bar, `${name}, unselected tab hovered`);
      await userEvent.hover(selected);
      await expectClassicPaint(bar, `${name}, selected tab hovered`);
      await userEvent.unhover(selected);
    }

    await userEvent.tab();
    first.focus();
    await expect(first.matches(':focus-visible')).toBe(true);
    if (themed) {
      await expect(first).toHaveStyle({ outline: 'rgb(0, 98, 255) solid 2px', outlineOffset: '-2px', boxShadow: 'none' });
    }
    await expectClassicPaint(plain, 'selected tab focused');
    await userEvent.keyboard('{ArrowRight}');
    await expect(second).toHaveFocus();
    await expectClassicPaint(plain, 'unselected tab focused');
    next.focus();
    await expect(next.matches(':focus-visible')).toBe(true);
    await expectClassicPaint(canvas.getByTestId('overflow'), 'scroll button focused');

    await userEvent.click(second);
    await userEvent.unhover(second);
    await expect(second).toHaveAttribute('aria-selected', 'true');
    await indicatorStopsAt(plain, second);
    await expectClassicPaint(plain, 'another tab selected');
  },
};

const hostless = (look: string) => () => {
  const restoreTheme = withoutStorybookTheme();
  const restoreLook = useLook(look)();
  return () => {
    restoreLook();
    restoreTheme();
  };
};

export const ClassicFloatingDark: Story = { ...ClassicFloating, globals: { theme: 'dark' } };
/** Without a host theme the design language showed most: its accent, selected fill and shadow have values of their own. */
export const ClassicFloatingHostless: Story = { ...ClassicFloating, beforeEach: hostless('') };
export const ClassicFloatingHostlessDark: Story = { ...ClassicFloatingHostless, globals: { theme: 'dark' } };

/** Only the default look paints the tinted tray and the solid selected tab with its shadow. */
export const DefaultLookFloating: Story = {
  beforeEach: hostless('default'),
  render: (args) => (
    <>
      <Tabs {...args} />
      <span data-testid="track" style={{ backgroundColor: 'var(--vgk-role-tint)' }} />
      <span
        data-testid="selected"
        style={{
          backgroundColor: 'light-dark(oklch(1 0 0), oklch(1 0 0 / 4.5%))',
          color: 'var(--vgk-role-fg)',
          boxShadow: 'var(--vgk-role-sh-card)',
          outline: '1px solid oklch(from var(--vgk-role-ring-color) l c h / 1)',
        }}
      />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const tabs = canvas.getByRole('tablist').closest<HTMLElement>('[data-slot="tabs"]')!;
    const expected = getComputedStyle(canvas.getByTestId('selected'));
    const tab = canvas.getByRole('tab', { name: 'Overview' });

    // The names above are real: this look sets the ones that differ from the classic value.
    await expect(getComputedStyle(document.body).getPropertyValue(VANGUARD_TOKEN_KNOBS['tabs.selectedFill'])).not.toBe('');
    await expect(expected.backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
    await expect(expected.boxShadow).not.toBe('none');
    await expect(tabs.firstElementChild).toHaveStyle({
      backgroundColor: getComputedStyle(canvas.getByTestId('track')).backgroundColor,
      boxShadow: 'none',
      backdropFilter: 'none',
    });
    await expect(await indicatorOf(tabs)).toHaveStyle({
      backgroundColor: expected.backgroundColor,
      mixBlendMode: 'normal',
      boxShadow: expected.boxShadow,
    });
    await expect(tab).toHaveStyle({ color: expected.color, fontWeight: '500' });
    await expect(canvas.getByText('Overview')).toHaveStyle({
      color: expected.color,
      fontWeight: '500',
      fontSize: '14px',
      lineHeight: '20px',
    });

    await userEvent.tab();
    tab.focus();
    await expect(tab.matches(':focus-visible')).toBe(true);
    await expect(getComputedStyle(tab).outlineColor).toBe(expected.outlineColor);
  },
};

export const DefaultLookFloatingDark: Story = { ...DefaultLookFloating, globals: { theme: 'dark' } };

export const FloatingPresetGeometry: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const list = canvas.getByRole('tablist');
    const track = list.closest('[data-slot="tabs"]')!.firstElementChild!;
    const tab = canvas.getByRole('tab', { name: 'Overview', selected: true });
    const label = canvas.getByText('Overview');
    const indicator = await waitFor(() => {
      const active = list.querySelector<HTMLElement>('[aria-hidden="true"]');
      expect(active).not.toBeNull();
      return active!;
    });

    const shadow = document.createElement('span');
    shadow.style.boxShadow = '0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)';
    canvasElement.append(shadow);
    const defaultLookShadow = getComputedStyle(shadow).boxShadow;
    shadow.remove();
    const designLanguage = {
      track: ['48px', '2px', '26px'],
      trigger: ['44px', '8px', '16px', '24px'],
      label: ['16px', '28px'],
      active: ['24px', 'none'],
    };
    const defaultLook = {
      track: ['36px', '3px', '10px'],
      trigger: ['30px', '4px', '8px', '8px'],
      label: ['14px', '20px'],
      active: ['8px', defaultLookShadow],
    };
    expect(readPresetStyles(() => {
      const tray = getComputedStyle(track);
      const trigger = getComputedStyle(tab);
      const active = getComputedStyle(indicator);
      const text = getComputedStyle(label);
      return {
        track: [tray.height, tray.paddingTop, tray.borderTopLeftRadius],
        trigger: [trigger.height, trigger.paddingTop, trigger.paddingLeft, trigger.borderTopLeftRadius],
        label: [text.fontSize, text.lineHeight],
        active: [active.borderTopLeftRadius, active.boxShadow],
      };
    })).toEqual({
      designLanguageLight: designLanguage,
      designLanguageDark: designLanguage,
      defaultLookLight: defaultLook,
      defaultLookDark: defaultLook,
    });
  },
};

export const HostlessTabPaint: Story = {
  beforeEach: withoutStorybookTheme,
  render: ({ tabs, value }) => (
    <>
      <div data-testid="highlight-tabs"><Tabs tabs={tabs} value={value} theme="highlight" /></div>
      <div data-testid="underline-tabs"><Tabs tabs={tabs} value={value} theme="underline" /></div>
      <div data-testid="floating-tabs"><Tabs tabs={tabs} value={value} theme="floating" /></div>
      <div data-testid="reseller-tabs" style={{ '--fn-fg-cta': '#123456', '--fn-bg-cta': '#654321' } as CSSProperties}>
        <Tabs tabs={tabs} value={value} theme="underline" />
      </div>
      <span data-testid="highlight-reference" style={{ backgroundColor: 'color-mix(in srgb, var(--vgk-role-accent) 10%, transparent)' }} />
    </>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const variant = (name: string) => within(canvas.getByTestId(`${name}-tabs`));
    const selected = (name: string) => variant(name).getByRole('tab', { selected: true });
    const measure = () => {
      const highlight = getComputedStyle(selected('highlight'));
      const underline = getComputedStyle(selected('underline'));
      const reseller = getComputedStyle(selected('reseller'));
      return {
        selected: [highlight.color, underline.color],
        selectedLabel: getComputedStyle(variant('underline').getByText('Overview')).color,
        inactiveLabel: getComputedStyle(variant('underline').getByText('Details')).color,
        floatingInactive: getComputedStyle(variant('floating').getByText('Details')).color,
        fill: highlight.backgroundColor === getComputedStyle(canvas.getByTestId('highlight-reference')).backgroundColor,
        line: [underline.borderBottomWidth, underline.borderBottomColor],
        reseller: [reseller.borderBottomWidth, reseller.borderBottomColor, getComputedStyle(variant('reseller').getByText('Overview')).color],
      };
    };
    const observed = readPresetStyles(measure);
    const fallback = (accent: string, muted: string) => ({
      selected: [accent, accent], selectedLabel: accent, inactiveLabel: muted, floatingInactive: muted,
      fill: true, line: ['2px', accent], reseller: ['2px', 'rgb(101, 67, 33)', 'rgb(18, 52, 86)'],
    });
    expect(observed.designLanguageLight.selected).toEqual(['rgb(25, 118, 210)', 'rgb(25, 118, 210)']);
    expect(observed.designLanguageDark.selected).toEqual(observed.designLanguageLight.selected);
    expect(observed.defaultLookLight).toEqual(fallback('oklch(0.205 0 0)', 'oklch(0.556 0 0)'));
    expect(observed.defaultLookDark).toEqual(fallback('oklch(0.922 0 0)', 'oklch(0.708 0 0)'));
  },
};

export const TabFocusRing: Story = {
  beforeEach: withoutStorybookTheme,
  render: ({ tabs, value }) => (
    <>
      <Tabs tabs={tabs} value={value} theme="floating" />
      <Tabs tabs={tabs} value={value} theme="highlight" />
      <Tabs tabs={tabs} value={value} theme="underline" />
      <div data-testid="branded-floating-tabs" style={{ '--button-muted-inverted-on-dark-focus-outline-color': '#123456' } as CSSProperties}>
        <Tabs tabs={tabs} value={value} theme="floating" />
      </div>
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const tabs = canvas.getAllByRole('tab');
    const branded = within(canvas.getByTestId('branded-floating-tabs')).getByRole('tab', { selected: true });
    const probe = document.createElement('span');
    canvasElement.append(probe);
    const expected = (tab: HTMLElement, ring: string) => {
      const brand = tab === branded ? '#123456' : undefined;
      probe.style.outline = `1px solid ${brand ?? `oklch(from ${ring} l c h / 1)`}`;
      probe.style.boxShadow = `0 0 0 3px oklch(from ${brand ?? ring} l c h / 0.5)`;
      const { outlineColor, boxShadow } = getComputedStyle(probe);
      return {
        outline: ['solid', '1px', '-1px', outlineColor],
        shadow: boxShadow,
        fits: true,
        underline: tab.getAttribute('data-variant') === 'underline' ? outlineColor : null,
      };
    };
    await userEvent.tab();
    try {
      const measured = tabs.map((tab) => {
        tab.focus();
        expect(tab.matches(':focus-visible')).toBe(true);
        const scroller = tab.closest('[data-slot="tabs-scroller"]')!;
        return readPresetStyles(() => {
          const { outlineStyle, outlineWidth, outlineOffset, outlineColor, boxShadow, borderBottomColor } = getComputedStyle(tab);
          const trigger = tab.getBoundingClientRect();
          const clip = scroller.getBoundingClientRect();
          const clearance = Math.min(trigger.left - clip.left, clip.right - trigger.right,
            trigger.top - clip.top, clip.bottom - trigger.bottom);
          return {
            outline: [outlineStyle, outlineWidth, outlineOffset, outlineColor],
            shadow: boxShadow,
            fits: clearance >= 2.9,
            underline: tab.getAttribute('data-variant') === 'underline' ? borderBottomColor : null,
          };
        });
      });
      expect(measured.map(({ designLanguageLight }) => designLanguageLight.outline.slice(0, 2)))
        .toEqual(tabs.map(() => ['none', '0px']));
      expect({ light: measured.map(({ defaultLookLight }) => defaultLookLight), dark: measured.map(({ defaultLookDark }) => defaultLookDark) })
        .toEqual({
          light: tabs.map((tab) => expected(tab, 'oklch(0.708 0 0 / 0.5)')),
          dark: tabs.map((tab) => expected(tab, 'oklch(0.556 0 0 / 0.5)')),
        });
    } finally {
      probe.remove();
    }
  },
};

export const DefaultDisabledTabs: Story = {
  beforeEach: () => {
    const restoreTheme = withoutStorybookTheme();
    const previousLook = document.body.getAttribute('data-design-language');
    document.body.setAttribute('data-design-language', 'default');
    return () => {
      if (previousLook === null) document.body.removeAttribute('data-design-language');
      else document.body.setAttribute('data-design-language', previousLook);
      restoreTheme();
    };
  },
  render: () => {
    const tabs = [
      { label: 'Before', value: 'before' },
      { label: 'Disabled', value: 'disabled', disabled: true, component: 'Disabled panel' },
      { label: 'After', value: 'after' },
    ];
    return (
      <>
        <Tabs ariaLabel="Floating tabs" value="before" theme="floating" tabs={tabs} keepInactiveTabsInDom />
        <Tabs ariaLabel="Underline tabs" value="before" theme="underline" tabs={tabs} keepInactiveTabsInDom />
      </>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const groups = ['Floating tabs', 'Underline tabs'].map((name) => within(canvas.getByRole('tablist', { name })));
    const disabled = () => groups.map((group) => group.queryByRole('tab', { name: 'Disabled' }));
    const paint = readPresetStyles(() => disabled().map((tab) => {
      if (!tab) return null;
      const css = getComputedStyle(tab);
      return [css.opacity, css.pointerEvents, css.visibility];
    }));
    const visibleDisabled = groups.map(() => ['0.5', 'none', 'visible']);
    expect([paint.defaultLookLight, paint.defaultLookDark]).toEqual([visibleDisabled, visibleDisabled]);

    for (const group of groups) {
      const tab = group.getByRole('tab', { name: 'Disabled' });
      await expect(tab).toBeDisabled();
      await expect(tab).toHaveAttribute('tabindex', '-1');
      const panel = document.getElementById(tab.getAttribute('aria-controls')!);
      await expect(panel).toHaveAttribute('aria-labelledby', tab.id);
      group.getByRole('tab', { name: 'Before' }).focus();
      await userEvent.keyboard('{ArrowRight}');
      await expect(group.getByRole('tab', { name: 'After' })).toHaveFocus();
    }

    document.body.setAttribute('data-design-language', '');
    await waitFor(() => expect(disabled()).toEqual([null, null]));
    document.body.removeAttribute('data-design-language');
    await waitFor(() => expect(disabled()).toEqual([null, null]));
  },
};

export const HostlessSelectedGeometry: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <Tabs theme="floating" value="overview" tabs={[
      { label: <span>Overview content</span>, value: 'overview' },
      { label: 'Details', value: 'details' },
    ]} />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const label = canvas.getByText('Overview content');
    const list = canvas.getByRole('tablist');
    const indicator = await waitFor(() => {
      const active = list.querySelector<HTMLElement>('[aria-hidden="true"]');
      expect(active).not.toBeNull();
      return active!;
    });
    const read = () => [
      getComputedStyle(label).fontSize,
      getComputedStyle(indicator).borderTopWidth,
      getComputedStyle(indicator).borderTopStyle,
    ];
    expect(readPresetStyles(read)).toEqual({
      designLanguageLight: ['16px', '0px', 'none'],
      designLanguageDark: ['16px', '0px', 'none'],
      defaultLookLight: ['14px', '0px', 'none'],
      defaultLookDark: ['14px', '1px', 'solid'],
    });
    indicator.style.setProperty('--fn-brd-gl', '#123456');
    expect(readPresetStyles(() => getComputedStyle(indicator).borderTopColor).defaultLookDark).toBe('rgb(18, 52, 86)');
  },
};
