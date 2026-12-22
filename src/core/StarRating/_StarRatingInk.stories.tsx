import type { StoryObj } from '@storybook/react-vite';
import { userEvent } from '@test-utils/storybook-browser-events';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, fn, waitFor, within } from 'storybook/test';
import { StarRating } from './StarRating';

export default { title: 'Vanguard/StarRating/Ink', beforeEach: withoutStorybookTheme };

export const FilledAndEmpty = {
  render: () => (
    <>
      <StarRating size={24} value={1.5} maxNumberOfStars={3} />
      <StarRating size={24} value={1} maxNumberOfStars={2} color="#123456" bgColor="#abcdef" />
    </>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const [defaultRating, hostedRating] = within(canvasElement).getAllByTestId('star-rating');
    const readInk = (root: HTMLElement, slot: string, starIndex: number, property: 'fill' | 'stroke' = 'fill') => {
      const star = within(root).getByTestId(`star-${starIndex}`);
      const path = star.querySelector(`[data-slot="${slot}"] path`)!;
      return getComputedStyle(path)[property];
    };
    await waitFor(() => expect(defaultRating.querySelectorAll('path')).toHaveLength(9));
    await waitFor(() => expect(hostedRating.querySelectorAll('path')).toHaveLength(6));
    const paint = readPresetStyles(() => ({
      filled: readInk(defaultRating, 'star-result', 0),
      empty: readInk(defaultRating, 'star-background', 2),
      halfFilled: readInk(defaultRating, 'star-result', 1),
      halfEmpty: readInk(defaultRating, 'star-background', 1),
      emptyStroke: readInk(defaultRating, 'star-background', 2, 'stroke'),
      halfEmptyStroke: readInk(defaultRating, 'star-background', 1, 'stroke'),
      hostedFilled: readInk(hostedRating, 'star-result', 0),
      hostedEmpty: readInk(hostedRating, 'star-background', 1),
    }));
    expect.soft(paint.defaultLookLight).toEqual({
      filled: 'oklch(0.145 0 0)',
      empty: 'none',
      halfFilled: 'oklch(0.145 0 0)',
      halfEmpty: 'none',
      emptyStroke: 'oklch(0.556 0 0)',
      halfEmptyStroke: 'oklch(0.556 0 0)',
      hostedFilled: 'rgb(18, 52, 86)',
      hostedEmpty: 'rgb(171, 205, 239)',
    });
    expect(paint.defaultLookDark).toEqual({
      filled: 'oklch(0.985 0 0)',
      empty: 'none',
      halfFilled: 'oklch(0.985 0 0)',
      halfEmpty: 'none',
      emptyStroke: 'oklch(0.708 0 0)',
      halfEmptyStroke: 'oklch(0.708 0 0)',
      hostedFilled: 'rgb(18, 52, 86)',
      hostedEmpty: 'rgb(171, 205, 239)',
    });
  },
};

export const DisabledInteraction: StoryObj<typeof StarRating> = {
  args: { size: 24, value: 1, step: 1, readonly: false, disabled: true, onValueChange: fn() },
  render: (args) => <StarRating {...args} />,
  play: async ({ canvasElement, args }) => {
    const star = within(canvasElement).getByTestId('star-2');
    const preview = star.querySelector('[data-slot="star-hover"]')!;
    await userEvent.hover(star);
    expect.soft(getComputedStyle(preview).width).toBe('0px');
    expect(star).toHaveAttribute('aria-disabled', 'true');
    const { page } = await import('vitest/browser');
    await page.elementLocator(star).click({ force: true });
    expect(args.onValueChange).not.toHaveBeenCalled();
  },
};
export const NeutralRatingShape: StoryObj<typeof StarRating> = {
  render: () => (
    <>
      <StarRating size={16} value={2.5} maxNumberOfStars={5} />
      <StarRating size={16} value={2.5} maxNumberOfStars={5} readonly={false} />
      <StarRating size={16} value={2.5} maxNumberOfStars={5} bgColor="#a36e27" />
    </>
  ),
  play: async ({ canvasElement }) => {
    const [readonly, interactive, custom] = within(canvasElement).getAllByTestId('star-rating');
    await waitFor(() => expect(canvasElement.querySelectorAll('[data-slot=star] path')).toHaveLength(45));
    const measure = (rating: HTMLElement) => {
      const stars = [...rating.querySelectorAll('[data-slot=star]')];
      const rect = stars[0].getBoundingClientRect();
      const next = stars[1].getBoundingClientRect();
      const empty = getComputedStyle(stars[3].querySelector('[data-slot=star-background] path')!);
      const selected = getComputedStyle(stars[0].querySelector('[data-slot=star-result] path')!);
      return {
        cell: [rect.width, rect.height],
        gap: next.left - rect.right,
        clipped: getComputedStyle(stars[2].querySelector('[data-slot=star-result]')!).width,
        empty: { fill: empty.fill, stroke: empty.stroke, strokeWidth: empty.strokeWidth },
        selected: selected.fill,
      };
    };
    const reads = readPresetStyles(() => ({ readonly: measure(readonly), interactive: measure(interactive), custom: measure(custom) }));
    for (const [mode, ink, selected] of [
      ['defaultLookLight', 'oklch(0.556 0 0)', 'oklch(0.145 0 0)'],
      ['defaultLookDark', 'oklch(0.708 0 0)', 'oklch(0.985 0 0)'],
    ] as const) {
      expect.soft(reads[mode].readonly).toEqual({
        cell: [17, 17], gap: 2, clipped: '8.5px', empty: { fill: 'none', stroke: ink, strokeWidth: '2px' }, selected,
      });
      expect.soft(reads[mode].interactive).toMatchObject({ cell: [21, 21], gap: 0, clipped: '8.5px' });
      expect.soft(reads[mode].custom.empty.fill).toBe('rgb(163, 110, 39)');
    }
    for (const [token, value] of [
      ['--vgk-star-rating-readonly-gap', '0px'],
      ['--vgk-star-rating-readonly-border-width', '2px'],
      ['--vgk-star-rating-empty-ink', 'var(--vgk-role-fg-muted)'],
      ['--vgk-star-rating-glyph-stroke-width', '0'],
    ]) canvasElement.style.setProperty(token, value);
    const restored = readPresetStyles(() => measure(readonly));
    expect(restored.defaultLookLight).toMatchObject({ cell: [21, 21], gap: 0, empty: { fill: 'oklch(0.556 0 0)', strokeWidth: '0px' } });
    expect(restored.defaultLookDark).toMatchObject({ cell: [21, 21], gap: 0, empty: { fill: 'oklch(0.708 0 0)', strokeWidth: '0px' } });
  },
};
