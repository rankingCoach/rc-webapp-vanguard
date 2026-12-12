import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties } from 'react';
import { expect, waitFor, within } from 'storybook/test';
import { userEvent } from '@test-utils/storybook-browser-events';
import { Button, ButtonTypes } from './Button';

const meta = { title: 'Vanguard/Button/Design Language', component: Button } satisfies Meta<typeof Button>;
export default meta;
type Story = StoryObj<typeof meta>;

const enableDesignLanguage = () => {
  document.body.setAttribute('data-design-language', '');
  return () => document.body.removeAttribute('data-design-language');
};

const focusTypes = [ButtonTypes.default, ButtonTypes.primary, ButtonTypes.secondary, ButtonTypes.shimmer, ButtonTypes.muted];
const noThemeOutline = Object.fromEntries(
  focusTypes.map((type) => [`--button-${type}-focus-outline-color`, 'initial']),
) as CSSProperties;

export const FocusAccent: Story = {
  beforeEach: enableDesignLanguage,
  render: () => (
    <div style={noThemeOutline}>
      {focusTypes.map((type) => <Button key={type} type={type} translate={false}>{type}</Button>)}
      <div style={{ '--button-shimmer-focus-outline-color': '#123456' } as CSSProperties}>
        <Button type={ButtonTypes.shimmer}>Reseller shimmer</Button>
      </div>
      <span data-testid="accent" style={{ color: 'var(--dl-accent)' }} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const accent = getComputedStyle(canvas.getByTestId('accent')).color;
    for (const type of focusTypes) {
      const button = canvas.getByRole('button', { name: new RegExp(`^${type}$`, 'i') });
      await userEvent.tab();
      await expect(button).toHaveFocus();
      await waitFor(() => {
        const { outlineStyle, outlineColor, outlineWidth } = getComputedStyle(button);
        return expect({ outlineStyle, outlineColor, outlineWidth }, type).toEqual({
          outlineStyle: 'solid',
          outlineColor: accent,
          outlineWidth: '2px',
        });
      });
    }
    await userEvent.tab();
    const resellerShimmer = canvas.getByRole('button', { name: 'Reseller shimmer' });
    await expect(resellerShimmer).toHaveFocus();
    await waitFor(() => expect(getComputedStyle(resellerShimmer).outlineColor).toBe('rgb(18, 52, 86)'));
  },
};

const invertedFocus = (type: ButtonTypes.primary | ButtonTypes.shimmer): Story => ({
  render: () => (
    <div style={{
      [`--button-${type}-focus-outline-color`]: '#123456',
      [`--button-${type}-inverted-focus-outline-color`]: '#e0f0ff',
    } as CSSProperties}>
      <Button type={type} inverted translate={false}>{`Inverted ${type}`}</Button>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const attribute = 'data-design-language';
    const previous = document.body.getAttribute(attribute);
    const button = within(canvasElement).getByRole('button', { name: `Inverted ${type}` });
    const transition = button.style.transition;
    button.style.transition = 'none';
    document.body.removeAttribute(attribute);

    try {
      await userEvent.tab();
      await expect(button).toHaveFocus();
      await expect(button.matches(':focus-visible')).toBe(true);
      await expect(getComputedStyle(button).outlineColor).toBe('rgb(224, 240, 255)');

      document.body.setAttribute(attribute, '');
      await expect(button).toHaveFocus();
      await expect(getComputedStyle(button).outlineColor).toBe('rgb(224, 240, 255)');
    } finally {
      button.style.transition = transition;
      if (previous === null) document.body.removeAttribute(attribute);
      else document.body.setAttribute(attribute, previous);
    }
  },
});

export const InvertedPrimaryFocus: Story = invertedFocus(ButtonTypes.primary);
export const InvertedShimmerFocus: Story = invertedFocus(ButtonTypes.shimmer);

export const SurfaceEffects: Story = {
  beforeEach: enableDesignLanguage,
  render: () => (
    <>
      <Button type={ButtonTypes.muted} blurred>Muted</Button>
      <Button type={ButtonTypes.primary}>Primary</Button>
      <span data-testid="muted-shadow" style={{ boxShadow: 'var(--dl-control-shadow)' }} />
      <span data-testid="muted-hover-shadow" style={{ boxShadow: 'var(--dl-control-shadow-hov)' }} />
      <span data-testid="primary-shadow" style={{ boxShadow: 'var(--dl-sh-cta)' }} />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const muted = canvas.getByRole('button', { name: 'Muted' });
    const primary = canvas.getByRole('button', { name: 'Primary' });
    const shadow = (element: HTMLElement) => getComputedStyle(element).boxShadow;

    await expect(shadow(muted)).toBe(shadow(canvas.getByTestId('muted-shadow')));
    await expect(getComputedStyle(muted, '::before').backdropFilter).toBe('blur(12px)');
    await expect(shadow(primary)).toBe(shadow(canvas.getByTestId('primary-shadow')));
    await userEvent.hover(muted);
    await waitFor(() => expect(shadow(muted)).toBe(shadow(canvas.getByTestId('muted-hover-shadow'))));
  },
};
