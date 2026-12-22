import type { StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';

import { Loader } from './Loader';

export default { title: 'Vanguard/Loader/Hostless' };

export const SpinnerPaint: StoryObj = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <Loader loading testId="spinner" />
      <div data-testid="spinner-ink" style={{ color: 'var(--vgk-role-fg)' }} />
    </>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const ring = canvas.getByTestId('spinner').querySelector('.uil-ring-css > div')!;
    const role = canvas.getByTestId('spinner-ink');
    const paint = readPresetStyles(() => getComputedStyle(ring).boxShadow.includes(getComputedStyle(role).color));
    expect.soft(paint.defaultLookLight).toBe(true);
    expect(paint.defaultLookDark).toBe(true);
  },
};
