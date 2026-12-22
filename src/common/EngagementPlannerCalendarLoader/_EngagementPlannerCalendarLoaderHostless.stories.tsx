import type { StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';

import { EngagementPlannerCalendarLoader } from './EngagementPlannerCalendarLoader';
import styles from './EngagementPlannerCalendarLoader.module.scss';

export default { title: 'Vanguard/EngagementPlannerCalendarLoader/Hostless' };

export const CalendarOutline: StoryObj = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <EngagementPlannerCalendarLoader loading />
      <span data-testid="role" style={{ borderTopColor: 'var(--vgk-role-line)' }} />
    </>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const target = canvasElement.querySelector(`.${styles.calendar}`)!;
    const role = canvas.getByTestId('role');
    const paint = readPresetStyles(() => getComputedStyle(target).borderTopStyle === 'solid' && getComputedStyle(target).borderTopColor === getComputedStyle(role).borderTopColor);
    expect.soft(paint.defaultLookLight).toBe(true);
    expect(paint.defaultLookDark).toBe(true);
  },
};
