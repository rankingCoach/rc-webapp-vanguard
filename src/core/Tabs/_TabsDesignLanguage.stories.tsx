import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties } from 'react';
import { expect, waitFor, within } from 'storybook/test';
import { readPresetStyles } from '@test-utils/storybook-preset-styles';
import { Tabs } from './Tabs';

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
