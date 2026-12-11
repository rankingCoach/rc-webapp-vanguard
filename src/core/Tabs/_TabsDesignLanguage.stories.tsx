import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties } from 'react';
import { expect, waitFor, within } from 'storybook/test';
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
