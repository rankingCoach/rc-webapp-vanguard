import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties } from 'react';
import { expect, waitFor, within } from 'storybook/test';
import { userEvent } from '@test-utils/storybook-browser-events';
import { RadioButton } from './RadioButton';

const meta = { title: 'Vanguard/RadioButton/Design Language', component: RadioButton } satisfies Meta<typeof RadioButton>;
export default meta;
type Story = StoryObj<typeof RadioButton>;

const common = {
  onChangeFn: () => undefined,
  theme: 'standard' as const,
  checked: true,
  translate: false,
};

export const CheckedAccentAndLabelFocus: Story = {
  beforeEach: () => {
    document.body.setAttribute('data-design-language', '');
    return () => document.body.removeAttribute('data-design-language');
  },
  render: () => (
    <>
      <div style={{ '--fn-bg-cta': 'initial', '--fn-bg-cta-hov': 'initial' } as CSSProperties}>
        <RadioButton {...common} inputName="accent" labelText="Accent" value="accent" />
      </div>
      <div style={{ '--fn-bg-cta': '#123456' } as CSSProperties}>
        <RadioButton {...common} inputName="themed" labelText="Themed" value="themed" />
      </div>
      <span data-testid="reference" style={{ color: 'var(--dl-accent)', boxShadow: 'var(--dl-ring)' }} />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const accent = canvas.getByText('Accent');
    const dial = (label: HTMLElement) => getComputedStyle(label.closest('.RadioButton-label-text')!, '::before');
    const reference = getComputedStyle(canvas.getByTestId('reference'));
    await expect(dial(accent).borderTopColor).toBe(reference.color);
    await expect(dial(canvas.getByText('Themed')).borderTopColor).toBe('rgb(18, 52, 86)');

    await userEvent.tab();
    await expect(canvas.getByRole('radio', { name: 'Accent' })).toHaveFocus();
    await waitFor(() => {
      expect(dial(accent).boxShadow).toBe(reference.boxShadow);
      expect(dial(accent).outlineStyle).toBe('solid');
    });
  },
};
