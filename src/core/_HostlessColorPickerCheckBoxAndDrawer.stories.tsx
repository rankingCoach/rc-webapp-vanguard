import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect } from 'storybook/test';
import './CheckBox/CheckBox.scss';
import color from './ColorPicker/ColorPicker.module.scss';
import drawer from './CustomDrawers/MultiSelectDrawer/MultiSelectDrawer.module.scss';

const meta = { title: 'Vanguard/Hostless/Color picker, checkbox and multi-select drawer' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const HostlessLightAndDark: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <input type="text" className={color.textInput} data-probe="text" />
      <input type="color" className={color.colorInput} data-probe="color" />
      <div className="vanguard-checkbox-container vanguard-checkbox-checked">
        <input type="checkbox" defaultChecked aria-label="Checked" />
        <div className="vanguard-checkbox" data-probe="checkbox" style={{ transition: 'none' }} />
      </div>
      <div className={drawer.multiSelectDrawerOption} data-probe="drawer">
        Option
      </div>
      <span
        data-probe="roles"
        style={{
          color: 'var(--vgk-role-surface-variant)',
          borderColor: 'var(--vgk-role-line)',
          backgroundColor: 'var(--vgk-check-box-checked-hover-fill)',
        }}
      />
    </>
  ),
  play: ({ canvasElement }) => {
    canvasElement.querySelector<HTMLInputElement>('input[type="checkbox"]')!.focus();
    const css = (name: string) => getComputedStyle(canvasElement.querySelector(`[data-probe="${name}"]`)!);
    const read = () => ({
      got: [
        css('text').borderTopColor,
        css('color').borderTopColor,
        css('checkbox').backgroundColor,
        css('drawer').backgroundColor,
      ],
      want: [
        css('roles').borderTopColor,
        css('roles').borderTopColor,
        css('roles').backgroundColor,
        css('roles').color,
      ],
    });
    const { defaultLookLight, defaultLookDark } = readPresetStyles(read);
    expect.soft(defaultLookLight.got).toEqual(defaultLookLight.want);
    expect.soft(defaultLookDark.got).toEqual(defaultLookDark.want);
  },
};
