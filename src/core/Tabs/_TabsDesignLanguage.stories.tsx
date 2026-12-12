import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties } from 'react';
import { expect, waitFor, within } from 'storybook/test';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { Tabs } from './Tabs';
import { userEvent } from '@test-utils/storybook-browser-events';

const meta = {
  title: 'Vanguard/Tabs/Design Language',
  component: Tabs,
  args: { tabs: [{ label: 'Overview', value: 'overview' }, { label: 'Details', value: 'details' }], value: 'overview', theme: 'floating' },
} satisfies Meta<typeof Tabs>;
export default meta;
type Story = StoryObj<typeof meta>;

export const FloatingSelected: Story = {
  beforeEach: () => {
    document.body.setAttribute('data-design-language', '');
    return () => document.body.removeAttribute('data-design-language');
  },
  render: (args) => (
    <div style={{
      '--button-muted-inverted-on-dark-background-color': 'initial',
      '--button-muted-inverted-on-dark-text-color': 'initial',
      '--button-muted-inverted-blend-mode': 'initial',
    } as CSSProperties}>
      <Tabs {...args} />
      <span data-testid="track" style={{ backgroundColor: 'var(--dl-control-fill)' }} />
      <span data-testid="selected" style={{ backgroundColor: 'var(--dl-selected)', color: 'var(--dl-selected-fg)' }} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const tabs = canvas.getByRole('tablist');
    const track = tabs.closest('[data-slot="tabs"]')!.firstElementChild!;
    const label = canvas.getByText('Overview');
    const selected = getComputedStyle(canvas.getByTestId('selected'));

    await expect(getComputedStyle(track).backgroundColor).toBe(getComputedStyle(canvas.getByTestId('track')).backgroundColor);
    await expect(label).toHaveStyle({ color: selected.color, fontWeight: '600' });
    await waitFor(() => {
      const indicator = tabs.querySelector<HTMLElement>('[aria-hidden="true"]');
      expect(indicator).not.toBeNull();
      const style = getComputedStyle(indicator!);
      expect(style.backgroundColor).toBe(selected.backgroundColor);
      expect(style.mixBlendMode).toBe('normal');
    });
  },
};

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
    const shadcnShadow = getComputedStyle(shadow).boxShadow;
    shadow.remove();
    const designLanguage = {
      track: ['48px', '2px', '26px'],
      trigger: ['44px', '8px', '16px', '24px'],
      label: ['16px', '28px'],
      active: ['24px', 'none'],
    };
    const shadcn = {
      track: ['36px', '3px', '10px'],
      trigger: ['30px', '4px', '8px', '8px'],
      label: ['14px', '20px'],
      active: ['8px', shadcnShadow],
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
      shadcnLight: shadcn,
      shadcnDark: shadcn,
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
      <span data-testid="highlight-reference" style={{ backgroundColor: 'color-mix(in srgb, var(--dl-accent) 10%, transparent)' }} />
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
    expect(observed.shadcnLight).toEqual(fallback('oklch(0.205 0 0)', 'oklch(0.556 0 0)'));
    expect(observed.shadcnDark).toEqual(fallback('oklch(0.922 0 0)', 'oklch(0.708 0 0)'));
  },
};

export const TabFocusRing: Story = {
  beforeEach: withoutStorybookTheme,
  render: ({ tabs, value }) => (
    <>
      <Tabs tabs={tabs} value={value} theme="floating" />
      <Tabs tabs={tabs} value={value} theme="highlight" />
      <Tabs tabs={tabs} value={value} theme="underline" />
      <div style={{ '--button-muted-inverted-on-dark-focus-outline-color': '#123456' } as CSSProperties}>
        <Tabs tabs={tabs} value={value} theme="floating" />
      </div>
    </>
  ),
  play: async ({ canvasElement }) => {
    const tabs = within(canvasElement).getAllByRole('tab', { selected: true });
    await userEvent.tab();
    for (const [index, tab] of tabs.entries()) {
      tab.focus();
      expect(tab.matches(':focus-visible')).toBe(true);
      const observed = readPresetStyles(() => {
        const { outlineStyle, outlineWidth, outlineColor } = getComputedStyle(tab);
        return [outlineStyle, outlineWidth, outlineColor];
      });
      expect(observed.designLanguageLight.slice(0, 2)).toEqual(['none', '0px']);
      expect(observed.shadcnLight).toEqual(['solid', '3px', index === 3 ? 'rgb(18, 52, 86)' : 'oklch(0.708 0 0 / 0.5)']);
      expect(observed.shadcnDark).toEqual(['solid', '3px', index === 3 ? 'rgb(18, 52, 86)' : 'oklch(0.556 0 0 / 0.5)']);
    }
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
      shadcnLight: ['14px', '0px', 'none'],
      shadcnDark: ['14px', '1px', 'solid'],
    });
    indicator.style.setProperty('--fn-brd-gl', '#123456');
    expect(readPresetStyles(() => getComputedStyle(indicator).borderTopColor).shadcnDark).toBe('rgb(18, 52, 86)');
  },
};
