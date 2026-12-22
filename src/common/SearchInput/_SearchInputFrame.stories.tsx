import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { SearchInput } from './SearchInput';

export default { title: 'BuildingBlocks/SearchInput/Compact frame' };

const rcShipped = {
  '--fn-bg-surface': '#fff',
  '--fn-fg': '#263349',
  '--fn-fg-light': '#506586',
  '--fn-fg-lightest': '#869cc0',
  '--fn-fg-on-dark': '#fff',
  '--fn-bg-hov-n-gl': '#b9c5d8',
  '--p500': '#006a85',
};
const rcDarkEnabled = {
  ...rcShipped,
  '--fn-bg-surface': 'light-dark(#fff, #18212f)',
  '--fn-fg': 'light-dark(#263349, #f6f9fc)',
  '--fn-fg-light': 'light-dark(#506586, #b9c5d8)',
  '--fn-fg-lightest': 'light-dark(#869cc0, #506586)',
  '--fn-bg-hov-n-gl': 'light-dark(#b9c5d8, #18212f)',
};

function contrast(surface: string, ink: string) {
  const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  function luminance(paint: string) {
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = paint;
    context.fillRect(0, 0, 1, 1);
    const { data } = context.getImageData(0, 0, 1, 1);
    expect(data[3], paint).toBe(255);
    const [red, green, blue] = Array.from(data.subarray(0, 3), (byte) => {
      const s = byte / 255;
      return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  }
  const bg = luminance(surface);
  const fg = luminance(ink);
  return (Math.max(bg, fg) + 0.05) / (Math.min(bg, fg) + 0.05);
}

function glyphInk(glyph: Element) {
  const { fill, color } = getComputedStyle(glyph);
  return fill === 'currentcolor' ? color : fill;
}

function frameStory(colors?: Record<string, string>) {
  const search = fn();
  return {
    beforeEach: () => {
      search.mockClear();
      const previousLook = document.body.getAttribute('data-design-language');
      document.body.setAttribute('data-design-language', 'default');
      const restoreTheme = colors ? withoutStorybookTheme() : undefined;
      const style = document.documentElement.style;
      const previous = Object.keys(colors ?? {}).map((key) => ({
        key, value: style.getPropertyValue(key), priority: style.getPropertyPriority(key),
      }));
      for (const [key, value] of Object.entries(colors ?? {})) style.setProperty(key, value);
      return () => {
        for (const { key, value, priority } of previous) {
          if (value) style.setProperty(key, value, priority);
          else style.removeProperty(key);
        }
        restoreTheme?.();
        if (previousLook === null) document.body.removeAttribute('data-design-language');
        else document.body.setAttribute('data-design-language', previousLook);
      };
    },
    render: () => (
      <div data-testid="toolbar" style={{
        display: 'flex', alignItems: 'center', gap: 8, maxWidth: 420,
        background: 'var(--fn-bg-surface, var(--vgk-role-surface))',
      }}>
        <button type="button" style={{ height: 36 }}>Filter</button>
        <SearchInput
          placeholder="Search a business"
          suggestions={[{ structuredFormatting: { mainText: 'Domino Pizza' } }]}
          onSearchChange={() => undefined}
          searchBusinessCallback={search}
          onSuggestionClick={() => undefined}
        />
      </div>
    ),
    play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
      const canvas = within(canvasElement);
      const toolbar = canvas.getByTestId('toolbar');
      const input = canvas.getByPlaceholderText('Search a business');
      const shell = input.closest('[data-slot="search-input"]')!.firstElementChild as HTMLElement;
      const filter = canvas.getByRole('button', { name: 'Filter' });
      const action = await waitFor(() => {
        const button = shell.querySelector<HTMLElement>(':scope > [role="button"]');
        expect(button).not.toBeNull();
        return button!;
      });
      const innerFrame = input.closest('.MuiOutlinedInput-root')!;
      const searchGlyph = await waitFor(() => {
        const path = innerFrame.querySelector('svg path');
        expect(path).not.toBeNull();
        return path!;
      });
      const actionGlyph = await waitFor(() => {
        const path = action.querySelector('svg path');
        expect(path).not.toBeNull();
        return path!;
      });
      const center = (node: Element) => (node.getBoundingClientRect().top + node.getBoundingClientRect().bottom) / 2;
      expect(shell.getBoundingClientRect().height).toBe(36);
      expect(Math.abs(center(shell) - center(filter))).toBeLessThan(1);
      expect(getComputedStyle(shell).borderTopLeftRadius).toBe('8px');
      expect(action.getBoundingClientRect().height).toBe(28);
      const idle = readPresetStyles(() => ({
        fill: getComputedStyle(shell).backgroundColor,
        placeholderInk: getComputedStyle(input, '::placeholder').color,
        searchInk: glyphInk(searchGlyph),
        actionFill: getComputedStyle(action).backgroundColor,
        actionInk: glyphInk(actionGlyph),
      }));
      for (const { fill, placeholderInk, searchInk, actionFill, actionInk } of [idle.defaultLookLight, idle.defaultLookDark]) {
        expect(contrast(fill, placeholderInk)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(fill, searchInk)).toBeGreaterThanOrEqual(3);
        expect(contrast(actionFill, actionInk)).toBeGreaterThanOrEqual(3);
      }

      filter.focus();
      await userEvent.tab();
      await expect(input).toHaveFocus();
      const focus = readPresetStyles(() => {
        const { outlineWidth, outlineColor, outlineOffset } = getComputedStyle(shell);
        const backdrop = getComputedStyle(toolbar).backgroundColor;
        return { outlineWidth, outlineColor, outlineOffset, backdrop };
      });
      for (const { outlineWidth, outlineColor, outlineOffset, backdrop } of [focus.defaultLookLight, focus.defaultLookDark]) {
        expect(outlineWidth).toBe('3px');
        expect(outlineOffset).toBe('-3px');
        expect(contrast(backdrop, outlineColor)).toBeGreaterThanOrEqual(3);
      }
      await waitFor(() => expect(getComputedStyle(innerFrame).boxShadow).toBe('none'));
      await userEvent.type(input, 'Domino');
      const match = await canvas.findByText('Domino Pizza');
      await expect(match).toBeVisible();
      const clearGlyph = await waitFor(() => {
        const path = innerFrame.querySelector('[data-icon="close"] path');
        expect(path).not.toBeNull();
        return path!;
      });
      const paint = readPresetStyles(() => ({
        fill: getComputedStyle(shell).backgroundColor,
        text: getComputedStyle(input).color,
        clearInk: glyphInk(clearGlyph),
        actionFill: getComputedStyle(action).backgroundColor,
        actionInk: glyphInk(actionGlyph),
      }));
      for (const { fill, text, clearInk, actionFill, actionInk } of [paint.defaultLookLight, paint.defaultLookDark]) {
        expect(contrast(fill, text)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(fill, clearInk)).toBeGreaterThanOrEqual(3);
        expect(contrast(actionFill, actionInk)).toBeGreaterThanOrEqual(3);
      }
      expect(shell.getBoundingClientRect().height).toBe(36);
      await userEvent.keyboard('{Enter}');
      expect(search).toHaveBeenCalledWith('Domino');
      await waitFor(() => expect(match).not.toBeInTheDocument());
    },
  };
}

export const StockTheme = frameStory();
export const RcShipped = frameStory(rcShipped);
export const RcDarkEnabled = frameStory(rcDarkEnabled);
export const Hostless = frameStory({});
