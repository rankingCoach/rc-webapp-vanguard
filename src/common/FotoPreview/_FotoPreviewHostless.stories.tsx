import type { StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';

import { FotoPreview } from './FotoPreview';
import styles from './FotoPreview.module.scss';

export default { title: 'Vanguard/FotoPreview/Hostless' };

export const EmptyPreview: StoryObj = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <FotoPreview mediaItems={[]} />
      <span data-testid="surface-role" style={{ backgroundColor: 'var(--vgk-role-line)' }} />
    </>
  ),
  play: ({ canvasElement }) => {
    const target = canvasElement.querySelector(`.${styles.noImage}`)!;
    const role = within(canvasElement).getByTestId('surface-role');
    const paint = readPresetStyles(() => getComputedStyle(target).backgroundColor === getComputedStyle(role).backgroundColor);
    expect.soft(paint.defaultLookLight).toBe(true);
    expect(paint.defaultLookDark).toBe(true);
  },
};
