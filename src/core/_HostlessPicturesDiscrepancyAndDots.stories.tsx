import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect } from 'storybook/test';
import picture from '../common/CompetitorBusinessPicture/CompetitorBusinessPicture.module.scss';
import discrepancy from '../common/Discrepancy/Discrepancy.module.scss';
import dots from '../common/DotsChart/DotsChart.module.scss';

const meta = { title: 'Vanguard/Hostless/Business picture, discrepancy and dots' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const HostlessLightAndDark: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <div className={picture.picture} data-probe="picture">
        <div className={picture.scrim} data-probe="scrim" />
      </div>
      <div className={discrepancy.headerMiddleLineHorizontal} data-probe="line">
        <button className={discrepancy.headerMiddleButton} data-probe="button">
          View
        </button>
      </div>
      <div style={{ backgroundColor: 'var(--vgk-role-overlay-color)' }}>
        <div className={dots.dotsChartDotFilled} data-probe="dot" style={{ transition: 'none' }} />
        <div className={dots.dotsChartDotEmpty} data-probe="empty" style={{ transition: 'none' }} />
      </div>
      <span
        data-probe="roles"
        style={{
          color: 'var(--vgk-role-surface)',
          backgroundColor: 'var(--vgk-role-surface-variant)',
          borderColor: 'var(--vgk-role-line)',
          outlineColor: 'light-dark(var(--vgk-role-background), var(--vgk-role-fg))',
          textDecorationColor:
            'color-mix(in srgb, light-dark(var(--vgk-role-background), var(--vgk-role-fg)) 20%, transparent)',
        }}
      />
    </>
  ),
  play: ({ canvasElement }) => {
    const css = (name: string) => getComputedStyle(canvasElement.querySelector(`[data-probe="${name}"]`)!);
    const read = () => ({
      got: [
        css('picture').backgroundColor,
        css('scrim').backgroundImage.startsWith('linear-gradient('),
        css('button').backgroundColor,
        css('line').borderBottomColor,
        css('dot').backgroundColor,
        css('empty').backgroundColor,
      ],
      want: [
        css('roles').backgroundColor,
        true,
        css('roles').color,
        css('roles').borderBottomColor,
        css('roles').outlineColor,
        css('roles').textDecorationColor,
      ],
    });
    const { defaultLookLight, defaultLookDark } = readPresetStyles(read);
    expect.soft(defaultLookLight.got).toEqual(defaultLookLight.want);
    expect.soft(defaultLookDark.got).toEqual(defaultLookDark.want);
  },
};
