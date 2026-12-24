import type { StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';

import styles from './Icon.module.scss';

export default { title: 'Vanguard/Icon/Hostless legacy font' };

export const FontFallback: StoryObj = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div style={{ fontFamily: 'monospace' }}>
      <span className={styles.icon} data-testid="legacy-icon">Icon</span>
      <span data-testid="fallback" style={{ fontFamily: 'var(--vgk-role-font-sans, system-ui)' }}>Font reference</span>
    </div>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const icon = canvas.getByTestId('legacy-icon');
    const fallback = canvas.getByTestId('fallback');
    const paint = readPresetStyles(() => getComputedStyle(icon).fontFamily === getComputedStyle(fallback).fontFamily);
    expect.soft(paint.defaultLookLight).toBe(true);
    expect(paint.defaultLookDark).toBe(true);
  },
};
