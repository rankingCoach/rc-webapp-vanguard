import type { StoryObj } from '@storybook/react-vite';
import { expectClassicPaint, readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';

import { EditOpeningTimes } from './EditOpeningTimes';

export default { title: 'Vanguard/EditOpeningTimes/Hostless' };

export const AllDayLabelInk: StoryObj = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <EditOpeningTimes
        alwaysOpen={false}
        days={[{ dayOfWeek: 'mon', open: true, openAllDay: true, intervals: [] }]}
        showAmPm={false}
      />
      <span data-testid="ink-role" style={{ color: 'var(--vgk-role-background)' }} />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const allDay = canvas.getByText('24h');
    const ink = canvas.getByTestId('ink-role');

    const matchesRole = () => getComputedStyle(allDay).color === getComputedStyle(ink).color;
    const configured = readPresetStyles(matchesRole);
    expect.soft(configured.defaultLookLight).toBe(true);
    expect.soft(configured.defaultLookDark).toBe(true);

    const button = allDay.closest('button')!;
    button.style.setProperty('--edit-opening-times-accent-on', 'initial');
    try {
      const fallback = readPresetStyles(matchesRole);
      expect.soft(fallback.defaultLookLight).toBe(true);
      expect(fallback.defaultLookDark).toBe(true);
    } finally {
      button.style.removeProperty('--edit-opening-times-accent-on');
    }
    button.style.transition = 'none';
    await expectClassicPaint(button, 'pressed chip without a host theme');
  },
};
