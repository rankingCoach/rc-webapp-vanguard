import type { StoryObj } from '@storybook/react-vite';
import { CheckBox } from '@vanguard/CheckBox/CheckBox';
import { Slider } from '@vanguard/Slider/Slider';
import { ToggleButton } from '@vanguard/ToggleButton/ToggleButton';
import { expect, waitFor, within } from 'storybook/test';
import { userEvent } from '@test-utils/storybook-browser-events';
import { ToggleButtonGroup } from './ToggleButtonGroup';

export default { title: 'Vanguard/ToggleButtonGroup/Selection colour fallbacks' };

const colours = (
  scheme: 'light' | 'dark',
  fallback: { border: string; thumb: string; label: string; hover: string },
): StoryObj => ({
  globals: { theme: scheme },
  beforeEach: () => {
    const { body } = document;
    const previous = body.getAttribute('data-design-language');
    body.setAttribute('data-design-language', '');
    return () => {
      if (previous === null) body.removeAttribute('data-design-language');
      else body.setAttribute('data-design-language', previous);
    };
  },
  render: () => (
    <div className="react-container" data-testid="selection-colours">
      <CheckBox testId="selection-checkbox" label="Include weekends" />
      <div style={{ width: 250 }}>
        <Slider value={30} min={0} max={100} />
      </div>
      <ToggleButtonGroup variant="segmented" exclusive value="days">
        <ToggleButton value="days">Days</ToggleButton>
        <ToggleButton value="weeks">Weeks</ToggleButton>
      </ToggleButtonGroup>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(document.documentElement).toHaveAttribute('data-color-scheme', scheme));
    const root = canvas.getByTestId('selection-colours');
    const checkBox = canvas.getByTestId('selection-checkbox').querySelector('.vanguard-checkbox')!;
    const thumb = root.querySelector<HTMLElement>('[data-slot="slider-thumb"]')!;
    const weeks = canvas.getByRole('button', { name: 'Weeks' });
    // The slider's surface-coloured thumb and the segmented control's label colours are the default look's only; the empty
    // attribute keeps the classic ones.
    const readDefaultLook = () => {
      document.body.setAttribute('data-design-language', 'default');
      try {
        return { thumb: getComputedStyle(thumb).backgroundColor, label: getComputedStyle(weeks).color };
      } finally {
        document.body.setAttribute('data-design-language', '');
      }
    };
    thumb.style.transition = 'none';
    // The default look is read after `waitFor`: switching the look inside it would trigger its own DOM observer again.
    const check = async ({ border, thumb: fill, label }: typeof fallback) => {
      await waitFor(() => expect(getComputedStyle(checkBox).borderTopColor).toBe(border));
      await expect(readDefaultLook()).toEqual({ thumb: fill, label });
    };
    const theme = {
      '--fn-brd-gl': '#123456',
      '--fn-bg-surface': '#234567',
      '--fn-fg-light': '#345678',
      '--fn-fg': '#456789',
    };
    const checkHover = async (label: string) => {
      await userEvent.hover(weeks);
      await expect(weeks.matches(':hover')).toBe(true);
      await expect(readDefaultLook().label).toBe(label);
      await userEvent.unhover(weeks);
    };

    try {
      Object.keys(theme).forEach((name) => root.style.setProperty(name, 'initial'));
      await check(fallback);
      await checkHover(fallback.hover);
      Object.entries(theme).forEach(([name, value]) => root.style.setProperty(name, value));
      await check({
        border: 'rgb(18, 52, 86)',
        thumb: 'rgb(35, 69, 103)',
        label: 'rgb(52, 86, 120)',
        hover: 'rgb(69, 103, 137)',
      });
      await checkHover('rgb(69, 103, 137)');
    } finally {
      Object.keys(theme).forEach((name) => root.style.removeProperty(name));
    }
  },
});

// The empty attribute keeps the classic checkbox, which has no border colour of its own: without a theme it is the text's.
export const Light = colours('light', {
  border: 'rgb(38, 51, 73)',
  thumb: 'oklch(1 0 0)',
  label: 'oklch(0.145 0 0)',
  hover: 'oklch(0.556 0 0)',
});

export const Dark = colours('dark', {
  border: 'rgb(246, 249, 252)',
  thumb: 'oklch(1 0 0)',
  label: 'oklch(0.985 0 0)',
  hover: 'oklch(0.708 0 0)',
});
