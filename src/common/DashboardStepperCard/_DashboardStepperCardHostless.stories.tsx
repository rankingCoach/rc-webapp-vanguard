import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect } from 'storybook/test';
import styles from './DashboardStepperCard.module.scss';

const meta = { title: 'Vanguard/Hostless/DashboardStepperCard' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const HostlessLightAndDark: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div className={styles.container} data-probe="card" style={{ transition: 'none' }}>
      <div className={styles.line} data-probe="line" />
      <div className={`${styles.line} ${styles.active}`} data-probe="active" />
      <div className={styles.benefits} data-probe="benefits" />
      <div className={styles.componentCard} data-probe="panel" />
      <span data-probe="surface" style={{ backgroundColor: 'var(--vgk-role-surface)' }} />
      <span data-probe="accent" style={{ backgroundColor: 'var(--vgk-role-accent)' }} />
      <span data-probe="line-role" style={{ backgroundColor: 'var(--vgk-role-line)' }} />
      <span data-probe="foreground" style={{ backgroundColor: 'var(--vgk-role-fg)' }} />
    </div>
  ),
  play: ({ canvasElement }) => {
    const paint = (name: string) =>
      getComputedStyle(canvasElement.querySelector(`[data-probe="${name}"]`)!).backgroundColor;
    const read = () => ({
      got: ['card', 'panel', 'line', 'active', 'benefits'].map(paint),
      want: ['surface', 'surface', 'line-role', 'accent', 'foreground'].map(paint),
    });
    const { defaultLookLight, defaultLookDark } = readPresetStyles(read);
    expect.soft(defaultLookLight.got).toEqual(defaultLookLight.want);
    expect.soft(defaultLookDark.got).toEqual(defaultLookDark.want);
  },
};
