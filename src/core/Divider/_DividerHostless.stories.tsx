import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect } from 'storybook/test';
import './Divider.scss';

const meta = { title: 'Vanguard/Hostless/Divider' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const HostlessLightAndDark: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <div className="rc-divider" />
      <span style={{ borderColor: 'var(--vgk-role-line)' }} />
    </>
  ),
  play: ({ canvasElement }) => {
    const read = () => ({
      painted: getComputedStyle(canvasElement.querySelector('.rc-divider')!).borderBottomColor,
      role: getComputedStyle(canvasElement.querySelector('span')!).borderBottomColor,
    });
    const { defaultLookLight, defaultLookDark } = readPresetStyles(read);
    expect.soft(defaultLookLight.painted).toBe(defaultLookLight.role);
    expect.soft(defaultLookDark.painted).toBe(defaultLookDark.role);
  },
};
