import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { ContentType } from '@vanguard/Documents/Document.types';
import { expect, fn } from 'storybook/test';
import { PhotoCarouselModal } from './PhotoCarouselModal';

/**
 * Hostless PhotoCarouselModal: with no host theme the default look paints the photo frame (fill and side borders) from
 * Vanguard's roles (host variable first); the design-language look keeps reading the host only.
 */
const meta = { title: 'Vanguard/PhotoCarouselModal/Hostless' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const PIXEL = 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';

export const Hostless: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div>
      <PhotoCarouselModal
        close={fn()}
        gallery={[
          { uuid: 'one', publicUrl: PIXEL, type: 'image', fileType: ContentType.IMAGE_JPEG, objectType: 'image' },
        ]}
      />
      <span data-probe style={{ color: 'var(--dl-surface-variant)' }} />
    </div>
  ),
  play: ({ canvasElement }) => {
    const photo = () => document.querySelector<HTMLElement>('[draggable="false"][style*="background-image"]')!;
    const read = () => {
      const css = getComputedStyle(photo());
      return {
        got: {
          fill: css.backgroundColor,
          left: css.borderLeftColor,
          right: css.borderRightColor,
          width: css.borderLeftWidth,
        },
        role: getComputedStyle(canvasElement.querySelector('[data-probe]')!).color,
      };
    };
    const styles = readPresetStyles(read);
    for (const look of [styles.shadcnLight, styles.shadcnDark]) {
      expect.soft(look.got).toEqual({ fill: look.role, left: look.role, right: look.role, width: '1px' });
    }
    expect.soft(styles.designLanguageLight.got.fill).toBe('rgba(0, 0, 0, 0)');
  },
};
