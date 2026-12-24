import type { StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { Text } from '@vanguard/Text/Text';
import { expect, within } from 'storybook/test';

import { GaPitchCard } from './GaPitchCard';
import styles from './GaPitchCard.module.scss';

export default { title: 'Vanguard/GaPitchCard/Hostless' };

export const PitchInk: StoryObj = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <GaPitchCard sentence={<Text>Reach more local customers.</Text>} />
      <div data-testid="roles" style={{ color: 'var(--vgk-role-fg)', borderColor: 'var(--vgk-role-fg-muted)' }} />
    </>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const heading = canvasElement.querySelector(`.${styles.headline}`)!;
    const sentence = canvas.getByText('Reach more local customers.');
    const roles = canvas.getByTestId('roles');
    const ink = readPresetStyles(() => ({
      headline: getComputedStyle(heading).color === getComputedStyle(roles).color,
      sentence: getComputedStyle(sentence).color === getComputedStyle(roles).borderColor,
    }));
    const wanted = { headline: true, sentence: true };
    expect.soft(ink.defaultLookLight).toEqual(wanted);
    expect(ink.defaultLookDark).toEqual(wanted);
  },
};
