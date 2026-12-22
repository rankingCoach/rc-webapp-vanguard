import type { StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';

import { resolveVanguardConfig } from '../../vanguard-config/vanguard-config';
import { VanguardConfigContext } from '../../vanguard-config/vanguard-config-context';
import { InfoBox } from './InfoBox';
import { InfoBoxBody } from './InfoBoxBody/InfoBoxBody';

export default { title: 'Vanguard/InfoBox/Hostless' };

export const WarningPaint: StoryObj = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    // The configuration knob also allows the legacy triangle in the default look.
    <VanguardConfigContext.Provider value={resolveVanguardConfig({ preset: 'classic' })}>
      <InfoBox type="warn" description="Verify your billing details" />
      <div data-testid="roles" style={{ color: 'var(--vgk-role-line)', backgroundColor: 'var(--vgk-role-warn-soft)' }} />
    </VanguardConfigContext.Provider>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const warning = await canvas.findByTestId('info-box-icon');
    const card = canvas.getByTestId('info-box-content');
    const roles = canvas.getByTestId('roles');
    const paint = readPresetStyles(() => ({
      triangle: getComputedStyle(warning, '::before').backgroundColor === getComputedStyle(roles).backgroundColor,
      border: getComputedStyle(card).borderTopColor === getComputedStyle(roles).color,
    }));
    const wanted = { triangle: true, border: true };
    expect.soft(paint.defaultLookLight).toEqual(wanted);
    expect(paint.defaultLookDark).toEqual(wanted);
  },
};

export const StandaloneDescriptionInk: StoryObj = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <InfoBoxBody description="One reminder" />
      <InfoBoxBody description={['First reminder', 'Second reminder']} />
      <span data-testid="description-ink" style={{ color: 'var(--vgk-role-fg-muted)' }} />
    </>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const roles = canvas.getByTestId('description-ink');
    const descriptions = ['One reminder', 'First reminder', 'Second reminder'].map((copy) => canvas.getByText(copy));
    const ink = readPresetStyles(() => descriptions.map((description) => getComputedStyle(description).color === getComputedStyle(roles).color));
    expect.soft(ink.defaultLookLight).toEqual([true, true, true]);
    expect(ink.defaultLookDark).toEqual([true, true, true]);
  },
};
