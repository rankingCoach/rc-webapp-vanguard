import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, waitFor, within } from 'storybook/test';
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
    const readInk = (root: HTMLElement, slot: string, starIndex: number) => {
      const star = within(root).getByTestId(`star-${starIndex}`);
      const path = star.querySelector(`[data-slot="${slot}"] path`)!;
      return getComputedStyle(path).fill;
    };
    await waitFor(() => expect(defaultRating.querySelectorAll('path')).toHaveLength(9));
    await waitFor(() => expect(hostedRating.querySelectorAll('path')).toHaveLength(6));
    const paint = readPresetStyles(() => ({
      filled: readInk(defaultRating, 'star-result', 0),
      empty: readInk(defaultRating, 'star-background', 2),
      halfFilled: readInk(defaultRating, 'star-result', 1),
      halfEmpty: readInk(defaultRating, 'star-background', 1),
      hostedFilled: readInk(hostedRating, 'star-result', 0),
      hostedEmpty: readInk(hostedRating, 'star-background', 1),
    }));
    expect.soft(paint.shadcnLight).toEqual({
      filled: 'oklch(0.145 0 0)',
      empty: 'oklch(0.556 0 0)',
      halfFilled: 'oklch(0.145 0 0)',
      halfEmpty: 'oklch(0.556 0 0)',
      hostedFilled: 'rgb(18, 52, 86)',
      hostedEmpty: 'rgb(171, 205, 239)',
    });
    expect(paint.shadcnDark).toEqual({
      filled: 'oklch(0.985 0 0)',
      empty: 'oklch(0.708 0 0)',
      halfFilled: 'oklch(0.985 0 0)',
      halfEmpty: 'oklch(0.708 0 0)',
      hostedFilled: 'rgb(18, 52, 86)',
      hostedEmpty: 'rgb(171, 205, 239)',
    });
  },
};
