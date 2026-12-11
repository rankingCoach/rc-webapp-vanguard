import { HoverableCard } from '@common/HoverableCard/HoverableCard';
import type { StoryObj } from '@storybook/react';
import { ColorPicker } from '@vanguard/ColorPicker/ColorPicker';
import { expect, waitFor, within } from 'storybook/test';
import { userEvent } from 'vitest/browser';

type Scheme = 'light' | 'dark';

const activateDesignLanguage = () => {
  const { body } = document;
  const previousLook = body.getAttribute('data-design-language');
  body.setAttribute('data-design-language', '');
  return () => {
    if (previousLook === null) body.removeAttribute('data-design-language');
    else body.setAttribute('data-design-language', previousLook);
  };
};

const controlStates = (scheme: Scheme): StoryObj => ({
  globals: { theme: scheme },
  beforeEach: activateDesignLanguage,
  render: () => (
    <div style={{ backgroundColor: 'var(--fn-bg-surface)', padding: 16 }}>
      <HoverableCard title="Card" onClick={() => undefined} buttonProps={{ children: 'Inspect' }}>
        Card details
      </HoverableCard>
      {/* tintPress is exported for hosts and currently has no internal production reader. */}
      <div data-testid="pressed-role" style={{ backgroundColor: 'var(--dl-tint-press)' }}>Pressed tint</div>
      <button type="button">Before color field</button>
      <ColorPicker testId="ring" label="Accent color" color="#336699" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(document.documentElement.style.colorScheme).toBe(scheme));
    const canvas = within(canvasElement);
    const button = canvas.getByRole('button', { name: 'Inspect' });
    const channels = scheme === 'light' ? '80, 101, 134' : '185, 197, 216';
    await expect(getComputedStyle(button).backgroundColor).toBe('rgba(' + channels + ', 0.08)');
    await userEvent.hover(button);
    await waitFor(() => expect(getComputedStyle(button).backgroundColor).toBe('rgba(' + channels + ', 0.14)'));
    await expect(getComputedStyle(canvas.getByTestId('pressed-role')).backgroundColor).toBe('rgba(' + channels + ', 0.2)');

    canvas.getByRole('button', { name: 'Before color field' }).focus();
    await userEvent.keyboard('{Tab}');
    const swatch = canvas.getByTestId('ring-color');
    await expect(swatch).toHaveFocus();
    const gap = scheme === 'light' ? 'rgb(255, 255, 255)' : 'rgb(246, 249, 252)';
    await expect(getComputedStyle(swatch).boxShadow).toContain(gap + ' 0px 0px 0px 2px');

    const before = document.body.style.getPropertyValue('--p500');
    document.body.style.setProperty('--p500', '#005577');
    try {
      await expect(getComputedStyle(swatch).boxShadow).toContain('rgb(0, 85, 119) 0px 0px 0px 4px');
    } finally {
      if (before) document.body.style.setProperty('--p500', before);
      else document.body.style.removeProperty('--p500');
    }
  },
});

export const ControlsLight = controlStates('light');
export const ControlsDark = controlStates('dark');

export default { title: 'Vanguard/Configuration/Shared palette' };
