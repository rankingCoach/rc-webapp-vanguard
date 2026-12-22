import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect } from 'storybook/test';
import picker from './DatePicker.module.scss';

/**
 * Hostless default look, C–D DatePicker paper: with no host theme these parts paint from Vanguard's roles (host variable
 * first). Expected values are read from role probes in the same look and scheme.
 */
const meta = { title: 'Vanguard/Hostless/C–D DatePicker paper' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const ROLES = ['--vgk-role-fg'] as const;

export const HostlessLightAndDark: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div>
      <div className={picker.paper} data-testid="picker-paper" />
      {ROLES.map((role) => (
        <span key={role} data-probe={role} style={{ color: `var(${role})` }} />
      ))}
    </div>
  ),
  play: ({ canvasElement }) => {
    const css = (id: string) => getComputedStyle(canvasElement.querySelector(`[data-testid="${id}"]`)!);
    const role = (name: (typeof ROLES)[number]) =>
      getComputedStyle(canvasElement.querySelector(`[data-probe="${name}"]`)!).color;
    const read = () => ({
      got: {
        pickerPaperInk: css('picker-paper').color,
      },
      want: {
        pickerPaperInk: role('--vgk-role-fg'),
      },
    });
    const styles = readPresetStyles(read);
    expect.soft(styles.defaultLookLight.got).toEqual(styles.defaultLookLight.want);
    expect.soft(styles.defaultLookDark.got).toEqual(styles.defaultLookDark.want);
  },
};
