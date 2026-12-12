import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties } from 'react';
import { expect, waitFor, within } from 'storybook/test';
import { userEvent } from '@test-utils/storybook-browser-events';
import { Switch } from './Switch';

const meta = { title: 'Vanguard/Switch/Design Language', component: Switch } satisfies Meta<typeof Switch>;
export default meta;
type Story = StoryObj<typeof Switch>;

export const AccentAndFocus: Story = {
  beforeEach: () => {
    document.body.setAttribute('data-design-language', '');
    return () => document.body.removeAttribute('data-design-language');
  },
  render: () => (
    <>
      <div style={{ '--button-primary-background-color': 'initial', '--fn-bg-cta': 'initial' } as CSSProperties}>
        <Switch testId="accent-switch" defaultChecked>Alerts</Switch>
      </div>
      <div style={{ '--button-primary-background-color': '#123456' } as CSSProperties}>
        <Switch testId="themed-switch" defaultChecked>Updates</Switch>
      </div>
      <span data-testid="accent" style={{ color: 'var(--dl-accent)', boxShadow: 'var(--dl-ring)' }} />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = within(canvas.getByTestId('accent-switch')).getByRole('checkbox');
    const themed = within(canvas.getByTestId('themed-switch')).getByRole('checkbox');
    const accent = getComputedStyle(canvas.getByTestId('accent'));
    await expect(input).toHaveStyle({ backgroundColor: accent.color });
    await expect(themed).toHaveStyle({ backgroundColor: '#123456' });
    await userEvent.tab();
    await expect(input).toHaveFocus();
    await waitFor(() => {
      const current = getComputedStyle(input);
      expect(current.borderTopColor).toBe(accent.color);
      expect(current.boxShadow).toBe(accent.boxShadow);
      expect(current.outlineStyle).toBe('solid');
    });
  },
};
