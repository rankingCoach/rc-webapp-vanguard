import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect } from 'storybook/test';
import { LineAlert } from './LineAlert';

/**
 * Hostless LineAlert: with no host theme the default look paints the fill, bar, text and shadow from Vanguard's roles
 * (host variable first); the design-language look keeps reading the host only.
 */
const meta = { title: 'Vanguard/LineAlert/Hostless' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const TYPES = { info: '--dl-accent', success: '--dl-ok-fg', danger: '--dl-err-fg', warning: '--dl-warn-fg' } as const;

export const Hostless: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div>
      {Object.entries(TYPES).map(([type, role]) => (
        <div key={type}>
          <LineAlert type={type as keyof typeof TYPES}>{type}</LineAlert>
          <span data-probe={type} style={{ color: `var(${role})` }} />
        </div>
      ))}
      <span data-probe="surface" style={{ color: 'var(--dl-surface)' }} />
    </div>
  ),
  play: ({ canvasElement }) => {
    const alert = (type: string) =>
      canvasElement.querySelector<HTMLElement>(`[data-slot="line-alert"][data-type="${type}"]`)!;
    const probe = (name: string) => getComputedStyle(canvasElement.querySelector(`[data-probe="${name}"]`)!).color;
    const read = () =>
      Object.keys(TYPES).map((type) => {
        const css = getComputedStyle(alert(type));
        return {
          type,
          bar: css.borderLeftColor,
          barWidth: css.borderLeftWidth,
          fill: css.backgroundColor,
          ink: getComputedStyle(alert(type).lastElementChild!).color,
          shadow: css.boxShadow,
        };
      });
    const want = () =>
      Object.keys(TYPES).map((type) => ({
        type,
        bar: probe(type),
        barWidth: '3px',
        fill: probe('surface'),
        ink: probe(type),
      }));
    const styles = readPresetStyles(() => ({ got: read(), want: want() }));
    for (const look of [styles.shadcnLight, styles.shadcnDark]) {
      expect.soft(look.got.map(({ shadow, ...rest }) => rest)).toEqual(look.want);
      for (const { shadow } of look.got) expect.soft(shadow).not.toBe('none');
    }
    // design-language look: still host-only, so without a host theme the fill stays unpainted
    expect.soft(styles.designLanguageLight.got[0].fill).toBe('rgba(0, 0, 0, 0)');
  },
};
