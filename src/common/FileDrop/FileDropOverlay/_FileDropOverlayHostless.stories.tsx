import type { StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';

import { FileDropOverlayAdoNote } from '../FileDropOverlayAdoNote/FileDropOverlayAdoNote';
import { FileDropOverlay } from './FileDropOverlay';
import styles from './FileDropOverlay.module.scss';

export default { title: 'Vanguard/FileDrop/Hostless overlay' };

export const OverlayPaint: StoryObj = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
    <FileDropOverlay
      isShown
      isFileDragOver
      layer="aboveAdoWindows"
      title="Drop files here"
      description="Uploads appear in the library"
      testId="drop-overlay"
    >
      <FileDropOverlayAdoNote testId="ado-note" />
    </FileDropOverlay>
      <span data-testid="drop-ink-roles" style={{
        color: 'light-dark(var(--vgk-role-background), var(--vgk-role-fg))',
        borderColor: 'color-mix(in srgb, light-dark(var(--vgk-role-background), var(--vgk-role-fg)) 85%, var(--vgk-role-overlay-color))',
        backgroundColor: 'color-mix(in srgb, light-dark(var(--vgk-role-background), var(--vgk-role-fg)) 60%, transparent)',
      }} />
    </>
  ),
  play: () => {
    const overlay = within(document.body).getByTestId('drop-overlay');
    const badge = overlay.querySelector(`.${styles.badge}`)!;
    const ring = overlay.querySelector(`.${styles.badgeRipple}`)!;
    const roles = within(document.body).getByTestId('drop-ink-roles');
    const paint = readPresetStyles(() => ({
      pool: getComputedStyle(overlay, '::before').backgroundImage.startsWith('radial-gradient('),
      badge: getComputedStyle(badge).backgroundColor !== 'rgba(0, 0, 0, 0)',
      ringStyle: getComputedStyle(ring).borderTopStyle,
      ringColor: getComputedStyle(ring).borderTopColor === getComputedStyle(roles).backgroundColor,
    }));
    const wanted = { pool: true, badge: true, ringStyle: 'solid', ringColor: true };
    expect.soft(paint.defaultLookLight).toEqual(wanted);
    expect(paint.defaultLookDark).toEqual(wanted);
  },
};

export const OverlayInk: StoryObj = {
  ...OverlayPaint,
  play: () => {
    const overlay = within(within(document.body).getByTestId('drop-overlay'));
    const title = overlay.getByText('Drop files here');
    const description = overlay.getByText('Uploads appear in the library');
    const adoNote = overlay.getByText('Ado adds the description and tags automatically after you upload.');
    const roles = within(document.body).getByTestId('drop-ink-roles');
    const colors = readPresetStyles(() => ({
      title: getComputedStyle(title).color === getComputedStyle(roles).color,
      description: getComputedStyle(description).color === getComputedStyle(roles).borderColor,
      adoNote: getComputedStyle(adoNote).color === getComputedStyle(roles).borderColor,
    }));
    const wanted = { title: true, description: true, adoNote: true };
    expect.soft(colors.defaultLookLight).toEqual(wanted);
    expect(colors.defaultLookDark).toEqual(wanted);
  },
};
