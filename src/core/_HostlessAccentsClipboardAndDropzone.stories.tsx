import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect } from 'storybook/test';
import band from '../common/DesignLanguageAccent/AccentSoftBand/AccentSoftBand.module.scss';
import frames from '../common/DesignLanguageAccent/AccentThemeFrames/AccentThemeFrames.module.scss';
import clipboard from './ClipboardText/ClipboardText.module.scss';
import drop from './DragAndDropFile/DragAndDropFile.module.scss';

const meta = { title: 'Vanguard/Hostless/Accent ink, clipboard and file dropzone' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const HostlessLightAndDark: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <div className={band.band} data-probe="band">
        Accent band
      </div>
      <div className={frames.card} data-probe="card">
        <span className={frames.themeName} data-probe="theme">
          Theme
        </span>
      </div>
      <div className={clipboard.copyGroup}>
        <button className={clipboard.copy} data-probe="copy">
          Copy
        </button>
      </div>
      <div className={`${drop.dropzone} ${drop.dragging}`} data-probe="dragging" style={{ transition: 'none' }}>
        Drop file
      </div>
      <span
        data-probe="roles"
        style={{
          color: 'var(--vgk-role-fg)',
          backgroundColor: 'var(--vgk-role-surface)',
          borderTopColor: 'var(--vgk-role-line)',
          borderRightColor: 'var(--vgk-role-accent)',
          borderBottomColor: 'var(--vgk-role-fg-muted)',
        }}
      />
    </>
  ),
  play: ({ canvasElement }) => {
    const css = (name: string) => getComputedStyle(canvasElement.querySelector(`[data-probe="${name}"]`)!);
    const read = () => ({
      got: [
        css('band').color,
        css('card').backgroundColor,
        css('theme').color,
        css('copy').borderTopColor,
        css('dragging').borderTopColor,
      ],
      want: [
        css('roles').color,
        css('roles').backgroundColor,
        css('roles').borderBottomColor,
        css('roles').borderTopColor,
        css('roles').borderRightColor,
      ],
    });
    const { defaultLookLight, defaultLookDark } = readPresetStyles(read);
    expect.soft(defaultLookLight.got).toEqual(defaultLookLight.want);
    expect.soft(defaultLookDark.got).toEqual(defaultLookDark.want);
  },
};
