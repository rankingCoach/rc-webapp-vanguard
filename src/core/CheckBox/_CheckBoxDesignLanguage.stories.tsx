import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties } from 'react';
import { expect, waitFor, within } from 'storybook/test';
import { userEvent } from '@test-utils/storybook-browser-events';
import { CheckBox } from './CheckBox';

const meta = { title: 'Vanguard/CheckBox/Design Language', component: CheckBox } satisfies Meta<typeof CheckBox>;
export default meta;
type Story = StoryObj<typeof CheckBox>;

export const SizeAccentAndFocus: Story = {
  beforeEach: () => {
    document.body.setAttribute('data-design-language', '');
    return () => document.body.removeAttribute('data-design-language');
  },
  render: () => (
    <>
      <div style={{ '--fn-bg-cta': 'initial', '--fn-bg-cta-hov': 'initial', '--fn-brd-gl': 'initial' } as CSSProperties}>
        <CheckBox testId="large" label="Large" defaultChecked />
        <CheckBox testId="small" label="Small" _size="small" />
      </div>
      <div style={{ '--fn-bg-cta': '#123456' } as CSSProperties}>
        <CheckBox testId="themed" label="Themed" defaultChecked />
      </div>
      <span data-testid="accent" style={{ color: 'var(--dl-accent)', boxShadow: 'var(--dl-ring)' }} />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const square = (name: string) => canvas.getByTestId(name).querySelector<HTMLElement>('.vanguard-checkbox')!;
    const large = square('large');
    const accent = getComputedStyle(canvas.getByTestId('accent'));
    await expect(large).toHaveStyle({ width: '18px', height: '18px', borderRadius: '5px', backgroundColor: accent.color });
    await expect(large.parentElement).toHaveStyle({ borderRadius: '5px' });
    await expect(square('small')).toHaveStyle({ width: '16px', height: '16px' });
    await expect(square('themed')).toHaveStyle({ backgroundColor: '#123456' });

    await userEvent.tab();
    await expect(within(canvas.getByTestId('large')).getByRole('checkbox')).toHaveFocus();
    await waitFor(() => {
      expect(getComputedStyle(large).boxShadow).toBe(accent.boxShadow);
      expect(getComputedStyle(large).outlineStyle).toBe('solid');
    });
  },
};
