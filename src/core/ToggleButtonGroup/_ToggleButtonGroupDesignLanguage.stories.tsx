import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties } from 'react';
import { expect, waitFor, within } from 'storybook/test';
import { userEvent } from '@test-utils/storybook-browser-events';
import { ToggleButton } from '../ToggleButton/ToggleButton';
import { ToggleButtonGroup } from './ToggleButtonGroup';

const meta = { title: 'Vanguard/ToggleButtonGroup/Design Language', component: ToggleButtonGroup } satisfies Meta<typeof ToggleButtonGroup>;
export default meta;
type Story = StoryObj<typeof ToggleButtonGroup>;

export const SegmentedTrackAndFocus: Story = {
  beforeEach: () => {
    const { body } = document;
    const radius = body.style.getPropertyValue('--buttons-border-radius');
    const priority = body.style.getPropertyPriority('--buttons-border-radius');
    body.setAttribute('data-design-language', '');
    body.style.setProperty('--buttons-border-radius', 'initial');
    return () => {
      body.removeAttribute('data-design-language');
      if (radius) body.style.setProperty('--buttons-border-radius', radius, priority);
      else body.style.removeProperty('--buttons-border-radius');
    };
  },
  render: () => (
    <div style={{
      '--button-muted-background-color': 'initial',
      '--button-muted-inverted-on-dark-background-color': 'initial',
      '--button-muted-inverted-on-dark-text-color': 'initial',
    } as CSSProperties}>
      <ToggleButtonGroup variant="segmented" exclusive value="days">
        <ToggleButton value="days">Days</ToggleButton>
        <ToggleButton value="weeks">Weeks</ToggleButton>
      </ToggleButtonGroup>
      <span data-testid="track" style={{ backgroundColor: 'var(--dl-control-fill)' }} />
      <span data-testid="selected" style={{ backgroundColor: 'var(--dl-selected)', color: 'var(--dl-selected-fg)' }} />
      <span data-testid="ring" style={{ boxShadow: 'var(--dl-ring)' }} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const group = canvas.getByRole('group');
    const days = canvas.getByRole('button', { name: 'Days' });
    const color = (id: string) => getComputedStyle(canvas.getByTestId(id)).backgroundColor;
    const { padding, borderRadius, backgroundColor } = getComputedStyle(group);
    await expect({ padding, borderRadius, backgroundColor }).toEqual({ padding: '4px', borderRadius: '999px', backgroundColor: color('track') });
    await expect(days).toHaveStyle({ backgroundColor: color('selected'), color: getComputedStyle(canvas.getByTestId('selected')).color, fontWeight: '600' });
    await userEvent.tab();
    await expect(days).toHaveFocus();
    await waitFor(() => {
      expect(getComputedStyle(days).boxShadow).toBe(getComputedStyle(canvas.getByTestId('ring')).boxShadow);
      expect(getComputedStyle(days).outlineStyle).toBe('solid');
    });
  },
};
