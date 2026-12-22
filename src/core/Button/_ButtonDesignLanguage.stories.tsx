import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties } from 'react';
import { expect, waitFor, within } from 'storybook/test';
import { userEvent } from '@test-utils/storybook-browser-events';
import { Button, ButtonTypes } from './Button';

const meta = { title: 'Vanguard/Button/Design Language', component: Button } satisfies Meta<typeof Button>;
export default meta;
type Story = StoryObj<typeof meta>;

const attribute = 'data-design-language';
const setLook = (look: string | null) => {
  if (look === null) document.body.removeAttribute(attribute);
  else document.body.setAttribute(attribute, look);
};
const useLook = (look: string) => () => {
  const previous = document.body.getAttribute(attribute);
  setLook(look);
  return () => setLook(previous);
};

const focusTypes = [ButtonTypes.default, ButtonTypes.primary, ButtonTypes.secondary, ButtonTypes.shimmer, ButtonTypes.muted];
const noThemeOutline = Object.fromEntries(
  focusTypes.map((type) => [`--button-${type}-focus-outline-color`, 'initial']),
) as CSSProperties;

/** The empty attribute keeps the classic button: no shadow, the 32px blur and the classic focus ring. */
export const ClassicButton: Story = {
  beforeEach: useLook(''),
  render: () => (
    <div style={noThemeOutline}>
      <style>{'.classic-button-story * { transition: none !important; }'}</style>
      <div className="classic-button-story">
        {focusTypes.map((type) =>
          type === ButtonTypes.muted ? (
            <Button key={type} type={ButtonTypes.muted} blurred translate={false}>{type}</Button>
          ) : (
            <Button key={type} type={type} translate={false}>{type}</Button>
          ),
        )}
      </div>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const read = (button: HTMLElement) => {
      const { boxShadow, outlineStyle, outlineColor, outlineWidth, outlineOffset } = getComputedStyle(button);
      return { boxShadow, outlineStyle, outlineColor, outlineWidth, outlineOffset };
    };
    const muted = canvas.getByRole('button', { name: /^muted$/i });

    for (const type of focusTypes) {
      const button = canvas.getByRole('button', { name: new RegExp(`^${type}$`, 'i') });
      await expect(getComputedStyle(button).boxShadow, type).toBe('none');
      await userEvent.tab();
      await expect(button).toHaveFocus();
      const focused = read(button);
      setLook(null);
      const classic = read(button);
      setLook('');
      await expect(focused, type).toEqual(classic);
      await expect(focused, type).toMatchObject({ boxShadow: 'none', outlineWidth: '2px', outlineOffset: '2px' });
    }

    await expect(getComputedStyle(muted, '::before').backdropFilter).toBe('blur(32px)');
    await userEvent.hover(muted);
    await expect(getComputedStyle(muted).boxShadow).toBe('none');
  },
};

/** The default look draws the focus ring in its own ring colour. */
export const FocusAccent: Story = {
  beforeEach: useLook('default'),
  render: () => (
    <div style={noThemeOutline}>
      {focusTypes.map((type) => <Button key={type} type={type} translate={false}>{type}</Button>)}
      <span data-testid="ring" style={{ color: 'var(--vgk-role-ring-color)' }} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const ring = getComputedStyle(canvas.getByTestId('ring')).color;
    for (const type of focusTypes) {
      const button = canvas.getByRole('button', { name: new RegExp(`^${type}$`, 'i') });
      await userEvent.tab();
      await expect(button).toHaveFocus();
      await waitFor(() => {
        const { outlineStyle, outlineColor, outlineWidth } = getComputedStyle(button);
        return expect({ outlineStyle, outlineColor, outlineWidth }, type).toEqual({
          outlineStyle: 'solid',
          outlineColor: ring,
          outlineWidth: '3px',
        });
      });
    }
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

/** The shadow and blur knobs act in the default look. */
export const SurfaceEffects: Story = {
  beforeEach: useLook('default'),
  render: () => (
    <div style={{
      '--vgk-button-muted-shadow': 'rgb(1, 2, 3) 0px 1px 2px 0px',
      '--vgk-button-muted-hover-shadow': 'rgb(4, 5, 6) 0px 2px 4px 0px',
      '--vgk-button-muted-backdrop-blur': '12px',
      '--vgk-button-primary-shadow': 'rgb(7, 8, 9) 0px 3px 6px 0px',
    } as CSSProperties}>
      <Button type={ButtonTypes.muted} blurred>Muted</Button>
      <Button type={ButtonTypes.primary}>Primary</Button>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const muted = canvas.getByRole('button', { name: 'Muted' });
    const primary = canvas.getByRole('button', { name: 'Primary' });

    await expect(getComputedStyle(muted).boxShadow).toBe('rgb(1, 2, 3) 0px 1px 2px 0px');
    await expect(getComputedStyle(muted, '::before').backdropFilter).toBe('blur(12px)');
    await expect(getComputedStyle(primary).boxShadow).toBe('rgb(7, 8, 9) 0px 3px 6px 0px');
    await userEvent.hover(muted);
    await waitFor(() => expect(getComputedStyle(muted).boxShadow).toBe('rgb(4, 5, 6) 0px 2px 4px 0px'));

    // the empty attribute ignores the knobs
    setLook('');
    await waitFor(() => expect(getComputedStyle(muted).boxShadow).toBe('none'));
    await waitFor(() => expect(getComputedStyle(primary).boxShadow).toBe('none'));
    await expect(getComputedStyle(muted, '::before').backdropFilter).toBe('blur(32px)');
  },
};
