import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';
import rcShipped from '../../../.storybook/rc-themes/direct-channel.css?raw';
import rcDarkEnabled from '../../../.storybook/rc-themes/direct-channel-dark.css?raw';
import { VanguardThemeProvider } from '../VanguardThemeProvider/VanguardThemeProvider';
import { AvatarStack } from './AvatarStack';

export default { title: 'Vanguard/AvatarStack/Compact layout' };

const image = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const items = Array.from({ length: 3 }, () => ({ image }));
const manyItems = Array.from({ length: 8 }, () => ({ image }));
const customItems = [{ image, borderColor: '#dc2626' }, ...items.slice(1)];
function stackStory(palette?: string) {
  return {
    beforeEach: () => {
      const previousLook = document.body.getAttribute('data-design-language');
      document.body.setAttribute('data-design-language', 'default');
      const restoreTheme = palette === undefined ? undefined : withoutStorybookTheme();
      const themeSheet = document.createElement('style');
      if (palette) {
        themeSheet.textContent = palette;
        document.head.append(themeSheet);
      }
      return () => {
        themeSheet.remove();
        restoreTheme?.();
        if (previousLook === null) document.body.removeAttribute('data-design-language');
        else document.body.setAttribute('data-design-language', previousLook);
      };
    },
    render: () => (
      <div>
        <div data-testid="default"><AvatarStack items={items} /></div>
        <div data-testid="explicit"><AvatarStack items={customItems} stackWidth="180px" defaultBorderColor="#0891b2" /></div>
        <div data-testid="explicit-default-paint"><AvatarStack items={items} stackWidth="180px" /></div>
        <div data-testid="custom-border"><AvatarStack items={customItems} defaultBorderColor="#0891b2" /></div>
        <div data-testid="single"><AvatarStack items={items.slice(0, 1)} /></div>
        <div data-testid="empty"><AvatarStack items={[]} /></div>
        <div data-testid="narrow" style={{ width: 96 }}><AvatarStack items={manyItems} /></div>
        <div data-testid="rtl" dir="rtl" style={{ width: 96 }}><AvatarStack items={manyItems} /></div>
        <div data-testid="column" style={{ width: 224 }}><AvatarStack items={manyItems} /></div>
      </div>
    ),
    play: ({ canvasElement }: { canvasElement: HTMLElement }) => {
      const canvas = within(canvasElement);
      const stack = (name: string) => canvas.getByTestId(name).querySelector<HTMLElement>('[data-slot="avatar-stack"]')!;
      const circles = (root: HTMLElement) => Array.from(root.querySelectorAll<HTMLElement>('[data-slot="avatar-stack-avatar"]'));
      const read = () => {
        const [first, second, third] = circles(stack('default'));
        const bounds = [first, second, third].map((circle) => circle.getBoundingClientRect());
        const explicit = stack('explicit');
        const custom = circles(stack('custom-border'));
        return {
          step: bounds.slice(1).map((circle, index) => circle.left - bounds[index].left),
          size: bounds.map(({ width, height }) => [width, height]),
          width: stack('default').getBoundingClientRect().width,
          explicit: {
            width: explicit.style.width,
            step: circles(explicit)[1].getBoundingClientRect().left - circles(explicit)[0].getBoundingClientRect().left,
            border: circles(explicit).map((circle) => getComputedStyle(circle).borderTopColor),
          },
          custom: custom.map((circle) => getComputedStyle(circle).borderTopColor),
          single: stack('single').getBoundingClientRect().width,
          empty: stack('empty').getBoundingClientRect().width,
        };
      };
      const styles = readPresetStyles(read);
      for (const result of [styles.defaultLookLight, styles.defaultLookDark]) {
        expect(result).toEqual({
          step: [24, 24],
          size: [[32, 32], [32, 32], [32, 32]],
          width: 80,
          explicit: { width: '180px', step: 45, border: ['rgb(220, 38, 38)', 'rgb(8, 145, 178)', 'rgb(8, 145, 178)'] },
          custom: ['rgb(220, 38, 38)', 'rgb(8, 145, 178)', 'rgb(8, 145, 178)'],
          single: 32,
          empty: 0,
        });
      }
      const readPaint = (root: HTMLElement) => circles(root).map((circle) => {
        const { backgroundColor, borderTopColor, borderTopWidth } = getComputedStyle(circle);
        return { backgroundColor, borderTopColor, borderTopWidth };
      });
      const paint = readPresetStyles(() => ({
        compact: readPaint(stack('default')),
        spread: readPaint(stack('explicit-default-paint')),
      }));
      for (const { compact, spread } of [paint.defaultLookLight, paint.defaultLookDark]) expect(compact).toEqual(spread);
      for (const [name, width] of [['narrow', 96], ['rtl', 96], ['column', 200]] as const) {
        const root = stack(name);
        const outer = root.getBoundingClientRect();
        expect(outer.width).toBe(width);
        const bounds = circles(root).map((circle) => circle.getBoundingClientRect());
        expect(bounds).toHaveLength(8);
        const span = bounds.at(-1)!.left - bounds[0].left;
        expect(span).toBeCloseTo((width - 32) * (name === 'rtl' ? -1 : 1), 0);
        for (const inner of bounds) {
          expect(inner.left).toBeGreaterThanOrEqual(outer.left - 0.1);
          expect(inner.right).toBeLessThanOrEqual(outer.right + 0.1);
        }
      }
    },
  };
}

export const StockTheme = stackStory();
export const RcShipped = stackStory(rcShipped);
export const RcDarkEnabled = stackStory(rcDarkEnabled);
export const Hostless = stackStory('');

export const RestoreDistributedLayout = {
  ...Hostless,
  render: () => (
    <VanguardThemeProvider config={{ preset: 'default', behaviour: { 'avatarStack.layout': 'distributed' } }}>
      <AvatarStack items={items} />
    </VanguardThemeProvider>
  ),
  play: ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const stack = canvasElement.querySelector<HTMLElement>('[data-slot="avatar-stack"]')!;
    const [first, second] = stack.querySelectorAll<HTMLElement>('[data-slot="avatar-stack-avatar"]');
    const snapshots = readPresetStyles(() => ({
      width: stack.getBoundingClientRect().width,
      step: second.getBoundingClientRect().left - first.getBoundingClientRect().left,
    }));
    expect(snapshots.defaultLookLight).toEqual({ width: 212, step: 45 });
    expect(snapshots.defaultLookDark).toEqual({ width: 212, step: 45 });
  },
};
