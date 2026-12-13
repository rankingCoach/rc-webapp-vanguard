import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect } from 'storybook/test';

import { ActionCard } from './ActionCard';

const meta = { title: 'Vanguard/ActionCard/Shape', component: ActionCard } satisfies Meta<typeof ActionCard>;
export default meta;
type Story = StoryObj<typeof ActionCard>;

export const UniformCardInsets: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div style={{ width: 360 }}>
      <ActionCard>Account information</ActionCard>
      <ActionCard transparent>Overlay account information</ActionCard>
      <ActionCard cardBodyStyle={{ padding: 8 }}>Account details</ActionCard>
    </div>
  ),
  play: ({ canvasElement }) => {
    const [regular, translucent, custom] = canvasElement.querySelectorAll<HTMLElement>('[data-slot=action-card]');
    const read = () => [regular, translucent, custom].map((card) => {
      const css = getComputedStyle(card);
      return {
        width: card.offsetWidth,
        radius: css.borderRadius,
        border: css.borderWidth,
        padding: getComputedStyle(card.querySelector('[data-slot=action-card-content]')!).padding,
        fill: css.backgroundColor,
        shadow: css.boxShadow !== 'none',
      };
    });
    const styles = readPresetStyles(read);
    const shape = { width: 360, radius: '14px', border: '1px', padding: '24px', shadow: true };
    for (const scheme of ['defaultLookLight', 'defaultLookDark'] as const) {
      expect(styles[scheme][0]).toMatchObject(shape);
      expect(styles[scheme][1].fill).not.toBe(styles[scheme][0].fill);
      expect(styles[scheme][1]).toMatchObject({
        width: 360, radius: '8px', border: '0px', padding: '16px 16px 16px 24px', shadow: false,
      });
      expect(styles[scheme][2].padding).toBe('8px');
    }

    const previousShape = {
      '--vgk-action-card-radius': '8px',
      '--vgk-action-card-border-width': '0px',
      '--vgk-action-card-shadow': 'none',
      '--vgk-action-card-body-padding': '16px 16px 16px 24px',
    };
    for (const [name, value] of Object.entries(previousShape)) regular.style.setProperty(name, value);
    try {
      const restored = readPresetStyles(() => read()[0]);
      const old = { width: 360, radius: '8px', border: '0px', padding: '16px 16px 16px 24px', shadow: false };
      expect(restored.defaultLookLight).toMatchObject(old);
      expect(restored.defaultLookDark).toMatchObject(old);
    } finally {
      for (const name of Object.keys(previousShape)) regular.style.removeProperty(name);
    }

    regular.style.setProperty('--fn-bg', 'rgb(210, 220, 230)');
    regular.style.setProperty('--fn-divider-gl', 'rgb(70, 80, 90)');
    const host = readPresetStyles(() => {
      const css = getComputedStyle(regular);
      return [css.backgroundColor, css.borderTopColor];
    });
    expect(host.defaultLookLight).toEqual(['rgb(210, 220, 230)', 'rgb(70, 80, 90)']);
    expect(host.defaultLookDark).toEqual(host.defaultLookLight);
  },
};
