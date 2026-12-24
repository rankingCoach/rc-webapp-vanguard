import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import type { CSSProperties } from 'react';
import { expect, waitFor } from 'storybook/test';
import { CardMotion } from './CardMotion';

const meta = { title: 'Vanguard/Hostless/CardMotion', component: CardMotion } satisfies Meta<typeof CardMotion>;
export default meta;
type Story = StoryObj<typeof meta>;

export const GlowFill: Story = {
  args: { delay: 0, glowIn: true, children: 'Glow card' },
  beforeEach: withoutStorybookTheme,
  render: (args) => (
    <>
      <div data-probe="hostless">
        <CardMotion {...args} />
      </div>
      <div data-probe="hosted" style={{ '--fn-bg': 'rgb(30, 60, 90)' } as CSSProperties}>
        <CardMotion {...args} />
      </div>
      <span data-probe="role" />
      <span data-probe="host-color" />
    </>
  ),
  play: async ({ canvasElement }) => {
    const probe = (name: string) => canvasElement.querySelector<HTMLElement>(`[data-probe="${name}"]`)!;
    const shells = await waitFor(() => {
      const nodes = [...canvasElement.querySelectorAll<HTMLElement>('[data-slot="card-motion-shell"]')];
      expect(nodes).toHaveLength(2);
      for (const node of nodes) expect(node.getAnimations().length).toBeGreaterThan(0);
      return nodes;
    });
    for (const node of shells) {
      for (const animation of node.getAnimations()) {
        animation.pause();
        animation.currentTime = 0;
      }
    }
    const alpha = parseFloat(shells[0].style.getPropertyValue('--card-motion-glow-alpha-from')) * 100;
    probe('role').style.backgroundColor = `color-mix(in srgb, var(--vgk-role-surface) ${alpha}%, transparent)`;
    probe('host-color').style.backgroundColor = `color-mix(in srgb, rgb(30, 60, 90) ${alpha}%, transparent)`;
    const background = (el: HTMLElement) => getComputedStyle(el).backgroundColor;
    const read = () => ({
      got: shells.map(background),
      want: [background(probe('role')), background(probe('host-color'))],
    });
    const { defaultLookLight, defaultLookDark } = readPresetStyles(read);
    expect.soft(defaultLookLight.got).toEqual(defaultLookLight.want);
    expect.soft(defaultLookDark.got).toEqual(defaultLookDark.want);
  },
};
