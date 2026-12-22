import type { StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';

import styles from './LocationCard.module.scss';

export default { title: 'Vanguard/LocationCard/Hostless map surfaces' };

export const MapSurfaces: StoryObj = {
  beforeEach: withoutStorybookTheme,
  // Exercise the map panel's two actual wrappers without starting a third-party map.
  render: () => (
    <>
      <div className={styles.whiteBackground} data-testid="map-sheet">
        <div className={styles.componentContainer} data-testid="map-container">Map placeholder</div>
      </div>
      <span data-testid="surface-role" style={{ backgroundColor: 'var(--vgk-role-surface)' }} />
      <span data-testid="variant-role" style={{ backgroundColor: 'var(--vgk-role-surface-variant)' }} />
    </>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const background = (id: string) => getComputedStyle(canvas.getByTestId(id)).backgroundColor;
    const paint = readPresetStyles(() => ({
      sheet: background('map-sheet') === background('surface-role'),
      placeholder: background('map-container') === background('variant-role'),
    }));
    expect.soft(paint.defaultLookLight).toEqual({ sheet: true, placeholder: true });
    expect(paint.defaultLookDark).toEqual({ sheet: true, placeholder: true });
  },
};
