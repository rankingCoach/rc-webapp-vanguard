import type { StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';

import { GeneratedWithAIPill } from './GeneratedWithAIPill';

export default { title: 'Vanguard/GeneratedWithAIPill/Hostless' };

export const PillPaint: StoryObj = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <GeneratedWithAIPill testId="pill" text="Found by AI" />
      <span
        data-testid="roles"
        style={{ color: 'var(--vgk-role-accent-strong)', backgroundColor: 'var(--vgk-role-tint)' }}
      />
    </>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const pill = canvas.getByTestId('pill');
    const label = canvas.getByText('Found by AI');
    const roles = canvas.getByTestId('roles');
    const paint = readPresetStyles(() => ({
      fill: getComputedStyle(pill).backgroundColor === getComputedStyle(roles).backgroundColor,
      pillInk: getComputedStyle(pill).color === getComputedStyle(roles).color,
      labelInk: getComputedStyle(label).color === getComputedStyle(roles).color,
    }));
    const wanted = { fill: true, pillInk: true, labelInk: true };
    expect.soft(paint.defaultLookLight).toEqual(wanted);
    expect(paint.defaultLookDark).toEqual(wanted);
  },
};
