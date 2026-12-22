import type { StoryObj } from '@storybook/react-vite';
import { userEvent } from '@test-utils/storybook-browser-events';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';

import { HoverableCard } from './HoverableCard';
import styles from './HoverableCard.module.scss';

export default { title: 'Vanguard/HoverableCard/Hostless' };

export const CardPaint: StoryObj = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <HoverableCard title="Business profile" subtitles={['Cafe', 'Bakery']} onClick={() => undefined} testId="email-card">
        <p>Listing details</p>
      </HoverableCard>
      <div className="SplitView-left-component">
        <HoverableCard title="Business type" onClick={() => undefined} testId="split-card">Split summary</HoverableCard>
      </div>
      <div data-testid="roles" style={{ backgroundColor: 'var(--vgk-role-surface-variant)', color: 'var(--vgk-role-fg-muted)', borderColor: 'var(--vgk-role-line)' }} />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const card = canvas.getByTestId('email-card');
    const split = canvas.getByTestId('split-card');
    const roles = canvas.getByTestId('roles');
    const separator = card.querySelector('[data-slot="hoverable-card-subtitles-separator"]')!;
    const content = card.querySelector(`.${styles.content}`)!;
    const atRest = readPresetStyles(() => {
      const expected = getComputedStyle(roles);
      return {
        splitSurface: getComputedStyle(split).backgroundColor === expected.backgroundColor,
        content: getComputedStyle(content).color === expected.color,
        separator: getComputedStyle(separator).boxShadow.includes(expected.borderColor),
      };
    });
    const wanted = { splitSurface: true, content: true, separator: true };
    expect.soft(atRest.defaultLookLight).toEqual(wanted);
    expect.soft(atRest.defaultLookDark).toEqual(wanted);
    const restingFill = readPresetStyles(() => getComputedStyle(card).backgroundColor);
    await userEvent.hover(card);
    const hoverFill = readPresetStyles(() => getComputedStyle(card).backgroundColor);
    expect.soft(hoverFill.defaultLookLight).not.toBe(restingFill.defaultLookLight);
    expect(hoverFill.defaultLookDark).not.toBe(restingFill.defaultLookDark);
  },
};
