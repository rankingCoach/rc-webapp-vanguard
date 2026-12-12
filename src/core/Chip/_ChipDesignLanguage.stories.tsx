import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties } from 'react';
import { expect, waitFor, within } from 'storybook/test';
import { userEvent } from '@test-utils/storybook-browser-events';
import { Chip } from './Chip';

const meta = { title: 'Vanguard/Chip/Design Language', component: Chip, args: { label: 'Chip' } } satisfies Meta<typeof Chip>;
export default meta;
type Story = StoryObj<typeof meta>;

export const DisplayAndClickable: Story = {
  beforeEach: () => {
    document.body.setAttribute('data-design-language', '');
    return () => document.body.removeAttribute('data-design-language');
  },
  render: () => (
    <div style={{
      '--fn-bg-var': 'initial',
      '--fn-brd-gl': 'initial',
      '--button-muted-background-color': 'initial',
      '--button-muted-hover-background-color': 'initial',
    } as CSSProperties}>
      <Chip testId="display" label="Display" variant="outlined" />
      <Chip testId="action" label="Action" onClick={() => undefined} />
      <span data-testid="display-fill" style={{ backgroundColor: 'var(--dl-tint)' }} />
      <span data-testid="control-fill" style={{ backgroundColor: 'var(--dl-control-fill)' }} />
      <span data-testid="hover-fill" style={{ backgroundColor: 'var(--dl-control-fill-hov)' }} />
      <span data-testid="ring" style={{ boxShadow: 'var(--dl-ring)' }} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const color = (id: string) => getComputedStyle(canvas.getByTestId(id)).backgroundColor;
    const action = canvas.getByRole('button', { name: 'Action' });
    const display = getComputedStyle(canvas.getByTestId('display'));
    await expect(display.borderRadius).toBe('999px');
    await expect(display.borderTopColor).toBe('rgba(0, 0, 0, 0)');
    await expect(color('display')).toBe(color('display-fill'));
    await expect(color('action')).toBe(color('control-fill'));
    await userEvent.hover(action);
    await waitFor(() => expect(color('action')).toBe(color('hover-fill')));
    await userEvent.tab();
    await expect(action).toHaveFocus();
    await waitFor(() => {
      expect(getComputedStyle(action).boxShadow).toBe(getComputedStyle(canvas.getByTestId('ring')).boxShadow);
      expect(getComputedStyle(action).outlineStyle).toBe('solid');
    });
  },
};
