import { HoverableCard } from '@common/HoverableCard/HoverableCard';
import { ToggleChip } from '@common/ToggleChip/ToggleChip';
import { WaitRing } from '@common/WaitRing/WaitRing';
import type { StoryObj } from '@storybook/react';
import { ColorPicker } from '@vanguard/ColorPicker/ColorPicker';
import { Drawer } from '@vanguard/Drawer/Drawer';
import { useState } from 'react';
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

const OverlayConsumers = () => {
  const [open, setOpen] = useState(false);

  return (
    <div style={{ backgroundColor: 'var(--fn-bg-surface)', padding: 16 }}>
      <ToggleChip pressed onToggle={() => undefined}>Selected chip</ToggleChip>
      <WaitRing />
      {/* The shared loader veil and skeleton highlight have no internal consumers yet. */}
      <div data-testid="loader-veil" style={{ backgroundColor: 'var(--dl-loader-veil)' }}>Loader veil</div>
      <div data-testid="skeleton-highlight" style={{ backgroundColor: 'var(--dl-skeleton-highlight)' }}>Skeleton highlight</div>
      <button type="button" onClick={() => setOpen(true)}>Open drawer</button>
      <Drawer open={open} variant="temporary" onClose={() => setOpen(false)}>
        Drawer content
      </Drawer>
    </div>
  );
};

const computedPaint = (property: 'backgroundColor' | 'boxShadow', value: string) => {
  const probe = document.createElement('span');
  probe.style[property] = value;
  document.body.appendChild(probe);
  const paint = getComputedStyle(probe)[property];
  probe.remove();
  return paint;
};

const overlayStates = (scheme: Scheme): StoryObj => ({
  globals: { theme: scheme },
  beforeEach: activateDesignLanguage,
  render: () => <OverlayConsumers />,
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(document.documentElement.style.colorScheme).toBe(scheme));
    const canvas = within(canvasElement);
    const isDark = scheme === 'dark';
    const themeProperties = ['--p100', '--p200', '--p700', '--fn-divider-gl', '--fn-shadow'];
    const { style } = document.body;
    const previous = themeProperties.map((name) => [name, style.getPropertyValue(name), style.getPropertyPriority(name)] as const);
    // Exercise the palette a consumer gets when the host does not supply these keys.
    for (const name of themeProperties) style.setProperty(name, 'initial');

    try {
      const chip = canvas.getByRole('button', { name: 'Selected chip' });
      await waitFor(() => expect(getComputedStyle(chip).backgroundColor).toBe(isDark ? 'rgb(38, 51, 73)' : 'rgb(221, 240, 245)'));
      await expect(getComputedStyle(chip).color).toBe(isDark ? 'rgb(109, 179, 255)' : 'rgb(0, 73, 93)');
      await userEvent.hover(chip);
      await waitFor(() => expect(getComputedStyle(chip).backgroundColor).toBe(isDark ? 'rgb(0, 54, 158)' : 'rgb(200, 230, 238)'));

      const disc = canvas.getByRole('status').querySelector<HTMLElement>('[aria-hidden="true"]')!;
      const ring = disc.firstElementChild!;
      await expect(getComputedStyle(ring).borderRightColor).toBe(isDark ? 'rgb(38, 51, 73)' : 'rgb(230, 234, 240)');
      const shadow = (base: string) => computedPaint(
        'boxShadow',
        `0 12px 40px color-mix(in srgb, ${base} 16%, transparent), 0 2px 6px color-mix(in srgb, ${base} 7%, transparent)`,
      );
      await expect(getComputedStyle(disc).boxShadow).toBe(shadow(isDark ? '#ffffff' : '#01040b'));
      style.setProperty('--fn-shadow', '#123456');
      await expect(getComputedStyle(disc).boxShadow).toBe(shadow('#123456'));

      const loaderBase = isDark ? '#18212f' : 'white';
      await expect(getComputedStyle(canvas.getByTestId('loader-veil')).backgroundColor).toBe(
        computedPaint('backgroundColor', `color-mix(in srgb, ${loaderBase} 45%, transparent)`),
      );
      await expect(getComputedStyle(canvas.getByTestId('skeleton-highlight')).backgroundColor).toBe(
        isDark ? 'rgb(185, 197, 216)' : 'rgb(255, 255, 255)',
      );

      await userEvent.click(canvas.getByRole('button', { name: 'Open drawer' }));
      const backdrop = document.querySelector<HTMLElement>('.MuiBackdrop-root')!;
      const modalBase = isDark ? '#090d17' : '#263349';
      await expect(getComputedStyle(backdrop).backgroundColor).toBe(
        computedPaint('backgroundColor', `color-mix(in srgb, ${modalBase} 38%, transparent)`),
      );
      await userEvent.keyboard('{Escape}');
    } finally {
      for (const [name, value, priority] of previous) {
        if (value) style.setProperty(name, value, priority);
        else style.removeProperty(name);
      }
    }
  },
});

export const OverlaysLight = overlayStates('light');
export const OverlaysDark = overlayStates('dark');

export default { title: 'Vanguard/Configuration/Shared palette' };
