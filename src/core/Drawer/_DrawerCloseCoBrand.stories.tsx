import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, readRenderedPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, waitFor, within } from 'storybook/test';
import { userEvent } from '@test-utils/storybook-browser-events';
import type { CSSProperties } from 'react';
import { AnchorTypes, Drawer } from './Drawer';

const meta = {
  title: 'Vanguard/Drawer close theme',
  component: Drawer,
} satisfies Meta<typeof Drawer>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ResellerFill: Story = {
  beforeEach: () => {
    const { body } = document;
    body.setAttribute('data-design-language', '');
    const colors = {
      '--button-muted-background-color': '#b90000',
      '--button-muted-hover-background-color': '#078b27',
      '--vgk-drawer-close-fill': '#1144cc',
      '--vgk-drawer-close-hover-fill': '#1155ee',
    };
    const previous = Object.entries(colors).map(([name, value]) => {
      const current = [name, body.style.getPropertyValue(name), body.style.getPropertyPriority(name)] as const;
      body.style.setProperty(name, value);
      return current;
    });
    return () => {
      body.removeAttribute('data-design-language');
      for (const [name, value, priority] of previous) {
        if (value) body.style.setProperty(name, value, priority);
        else body.style.removeProperty(name);
      }
    };
  },
  args: { open: true, showCloseButton: true, variant: 'persistent', children: 'Drawer content' },
  play: async ({ canvasElement }) => {
    const close = await waitFor(() => {
      const button = canvasElement.querySelector<HTMLButtonElement>('[data-slot="drawer-paper"] button');
      expect(button).not.toBeNull();
      return button!;
    });

    await expect(close).toHaveStyle({ backgroundColor: '#b90000' });
    await userEvent.hover(close);
    await waitFor(() => expect(close).toHaveStyle({ backgroundColor: '#078b27' }));
  },
};

export const PresetInnerEdge: Story = {
  render: () => (
    <>
      <Drawer open variant="temporary" anchor={AnchorTypes.right}>Right sheet</Drawer>
      <div style={{ '--fn-divider-gl': 'initial' } as CSSProperties}>
        <Drawer open variant="persistent" anchor={AnchorTypes.left}>Left sheet</Drawer>
        <Drawer open variant="persistent" anchor={AnchorTypes.bottom}>Bottom sheet</Drawer>
      </div>
      <div style={{ '--fn-divider-gl': '#123456' } as CSSProperties}>
        <Drawer open variant="persistent" anchor={AnchorTypes.top}>Top sheet</Drawer>
      </div>
    </>
  ),
  play: ({ canvasElement }) => {
    const paper = (anchor: AnchorTypes) => document.querySelector<HTMLElement>(`[data-slot="drawer-paper"][data-anchor="${anchor}"]`)!;
    expect(canvasElement.contains(paper(AnchorTypes.left))).toBe(true);
    paper(AnchorTypes.right).style.setProperty('--fn-divider-gl', 'initial');
    const read = () => {
      const right = getComputedStyle(paper(AnchorTypes.right));
      const left = getComputedStyle(paper(AnchorTypes.left));
      const top = getComputedStyle(paper(AnchorTypes.top));
      const bottom = getComputedStyle(paper(AnchorTypes.bottom));
      return [
        [right.borderLeftWidth, right.borderLeftColor, right.borderRightWidth],
        [left.borderRightWidth, left.borderRightColor, left.borderLeftWidth],
        [top.borderBottomWidth, top.borderBottomColor, top.borderTopWidth],
        [bottom.borderTopWidth, bottom.borderTopColor, bottom.borderBottomWidth],
      ];
    };
    const original = ['1px', 'rgba(0, 0, 0, 0.12)', '0px'];
    const preset = (color: string) => [
      ['1px', color, '0px'], ['1px', color, '0px'], ['1px', 'rgb(18, 52, 86)', '0px'], ['1px', color, '0px'],
    ];
    const observed = readPresetStyles(read);
    for (const look of [observed.designLanguageLight, observed.designLanguageDark]) {
      expect(look[0][0]).toBe('0px');
      expect(look.slice(1)).toEqual([original, original, original]);
    }
    expect(observed.defaultLookLight).toEqual(preset('oklch(0.922 0 0)'));
    expect(observed.defaultLookDark).toEqual(preset('oklch(1 0 0 / 0.1)'));
  },
};

export const HostlessSheetTitle: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div style={{ '--heading-typeface': 'monospace' } as CSSProperties}>
      <Drawer open title="Sheet settings" description="Choose a preference.">Settings content</Drawer>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const title = canvas.getByRole('heading', { name: 'Sheet settings' });
    const description = canvas.getByText('Choose a preference.');
    const header = title.closest('[data-slot="header"]')!;
    const read = () => {
      const heading = getComputedStyle(title);
      const copy = getComputedStyle(description);
      return {
        title: [heading.fontSize, heading.lineHeight, heading.fontWeight, heading.fontFamily],
        description: [copy.fontSize, copy.lineHeight, copy.color],
        gap: getComputedStyle(header).gap,
        padding: getComputedStyle(header.parentElement!.parentElement!).padding,
      };
    };
    const observed = await readRenderedPresetStyles(read);
    expect(observed.designLanguageDark.title).toEqual(observed.designLanguageLight.title);
    const expected = (ink: string) => ({
      title: ['18px', '24px', '600', 'monospace'],
      description: ['14px', '20px', ink], gap: '6px', padding: '16px',
    });
    expect(observed.defaultLookLight).toEqual(expected('oklch(0.556 0 0)'));
    expect(observed.defaultLookDark).toEqual(expected('oklch(0.708 0 0)'));
  },
};

export const SheetHeaderInset: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <Drawer open variant="temporary" showCloseButton title="Sheet inset">
      Settings
    </Drawer>
  ),
  play: async () => {
    const title = await within(document.body).findByRole('heading', { name: 'Sheet inset' });
    const inner = title.closest('[data-slot="header"]')!.parentElement!;
    const header = inner.parentElement!;
    const close = within(header).getByRole('button');
    const read = () => {
      const edges = header.getBoundingClientRect();
      return {
        padding: getComputedStyle(header).padding,
        titlePadding: getComputedStyle(inner).padding,
        titleInset: Math.round(title.getBoundingClientRect().left - edges.left),
        closeInset: Math.round(edges.right - close.getBoundingClientRect().right),
      };
    };
    const observed = readPresetStyles(read);
    expect(observed.designLanguageLight.padding).toBe('0px');
    expect(observed.designLanguageDark).toEqual(observed.designLanguageLight);
    const inset = { padding: '16px', titlePadding: '0px', titleInset: 16, closeInset: 16 };
    expect(observed.defaultLookLight).toEqual(inset);
    expect(observed.defaultLookDark).toEqual(inset);
  },
};

export const SheetSectionGap: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <Drawer open title="Regular sheet">Settings</Drawer>
      <Drawer open anchor={AnchorTypes.left} title="Managed sheet">
        <div data-slot="drawer-layout">Managed settings</div>
      </Drawer>
    </>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const regular = canvas.getByRole('heading', { name: 'Regular sheet' }).closest<HTMLElement>('[data-slot=drawer-paper]')!;
    const managed = canvas.getByText('Managed settings').closest<HTMLElement>('[data-slot=drawer-paper]')!;
    const gap = (element: HTMLElement) => getComputedStyle(element.firstElementChild!).rowGap;
    const observed = readPresetStyles(() => [gap(regular), gap(managed)]);
    expect(observed.designLanguageLight).toEqual(['8px', '0px']);
    expect(observed.designLanguageDark).toEqual(['8px', '0px']);
    expect.soft(observed.defaultLookLight).toEqual(['16px', '0px']);
    expect.soft(observed.defaultLookDark).toEqual(['16px', '0px']);

    regular.style.setProperty('--vgk-drawer-section-gap', '8px');
    try {
      expect(readPresetStyles(() => gap(regular)).defaultLookLight).toBe('8px');
    } finally {
      regular.style.removeProperty('--vgk-drawer-section-gap');
    }
  },
};
