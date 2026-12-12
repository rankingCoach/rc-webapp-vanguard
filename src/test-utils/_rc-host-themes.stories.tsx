import { expect, within } from 'storybook/test';
import { applyHostTheme, DEFAULT_HOST_THEME, RC_THEMES } from '../../.storybook/rc-host-theme';
import { Button, ButtonTypes } from '../core/Button/Button';

/**
 * Browser smoke for the Storybook "Host theme" toolbar (D31): the default selection changes nothing, each imported
 * rc theme applies its own palette and a component still renders under it, and the stock theme comes back.
 */
export default { title: 'Test utils/Host theme toolbar' };

const rcThemeCss = import.meta.glob<string>('../../.storybook/rc-themes/*.css', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const cssFor = (id: string) => rcThemeCss[`../../.storybook/rc-themes/${id}.css`];
const declared = (css: string, property: string) => new RegExp(`${property}:\\s*([^;]+);`).exec(css)?.[1].trim();

export const EveryThemeAppliesAndRestores = {
  render: () => (
    <Button type={ButtonTypes.primary} testId="themed">
      Themed button
    </Button>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const button = within(canvasElement).getByRole('button', { name: 'Themed button' });
    const root = document.documentElement;
    const p100 = () => getComputedStyle(root).getPropertyValue('--p100').trim();
    const stockMedia = () =>
      Array.from(document.querySelectorAll('style[data-vite-dev-id]'))
        .filter((style) => (style.getAttribute('data-vite-dev-id') ?? '').includes('/.storybook/theming.css'))
        .map((style) => style.getAttribute('media'));
    const stock = { p100: p100(), media: stockMedia(), paint: getComputedStyle(button).backgroundColor };
    expect(stock.media.length).toBeGreaterThan(0);

    applyHostTheme(DEFAULT_HOST_THEME, undefined);
    expect({ p100: p100(), media: stockMedia(), paint: getComputedStyle(button).backgroundColor }).toEqual(stock);
    expect(document.querySelector('style[data-rc-host-theme]')).toBeNull();

    try {
      for (const { id } of RC_THEMES) {
        const css = cssFor(id);
        expect(css?.length ?? 0, id).toBeGreaterThan(10_000);
        applyHostTheme(id, css);
        expect(
          stockMedia().every((media) => media === 'not all'),
          id,
        ).toBe(true);
        const expected = declared(css, '--p100')!;
        const probe = document.createElement('i');
        probe.style.color = expected;
        document.body.append(probe);
        const expectedColor = getComputedStyle(probe).color;
        probe.style.color = 'var(--p100)';
        expect(getComputedStyle(probe).color, `${id} --p100`).toBe(expectedColor);
        probe.remove();
        const box = button.getBoundingClientRect();
        expect(box.width * box.height, `${id} renders`).toBeGreaterThan(0);
      }
    } finally {
      applyHostTheme(DEFAULT_HOST_THEME, undefined);
    }
    expect({ p100: p100(), media: stockMedia(), paint: getComputedStyle(button).backgroundColor }).toEqual(stock);
    expect(document.querySelector('style[data-rc-host-theme]')).toBeNull();
  },
};
