import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect } from 'storybook/test';
import soon from '../common/ComingSoonCard/ComingSoonCard.module.scss';
import badge from '../common/DiscountBadge/DiscountBadge.module.scss';
import display from './Documents/DocumentDisplay/DocumentDisplay.module.scss';
import upload from './Documents/DocumentUpload/DocumentUpload.module.scss';

const meta = { title: 'Vanguard/Hostless/Coming soon, discount and documents' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const HostlessLightAndDark: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <div className={soon.card} data-probe="soon" style={{ transition: 'none' }}>
        Coming soon
      </div>
      <div className={badge.badge} data-probe="price">
        <div className={badge.dashedBorder}>Discount</div>
      </div>
      <div className={display.image} data-probe="image" />
      <div className={upload.button} data-probe="upload" style={{ transition: 'none' }}>
        Upload
      </div>
      <span
        data-probe="roles"
        style={{
          color: 'var(--vgk-role-surface)',
          backgroundColor: 'var(--vgk-role-surface-variant)',
          borderColor: 'var(--agent-accent, var(--vgk-role-hi-fallback))',
          outlineColor: 'color-mix(in srgb, var(--vgk-role-overlay-color) 70%, transparent)',
        }}
      />
    </>
  ),
  play: ({ canvasElement }) => {
    const css = (name: string) => getComputedStyle(canvasElement.querySelector(`[data-probe="${name}"]`)!);
    const read = () => ({
      got: [
        css('soon').backgroundColor,
        css('price').backgroundColor,
        css('image').backgroundColor,
        css('upload').backgroundColor,
      ],
      want: [css('roles').color, css('roles').borderTopColor, css('roles').outlineColor, css('roles').backgroundColor],
    });
    const { defaultLookLight, defaultLookDark } = readPresetStyles(read);
    expect.soft(defaultLookLight.got).toEqual(defaultLookLight.want);
    expect.soft(defaultLookDark.got).toEqual(defaultLookDark.want);
  },
};
