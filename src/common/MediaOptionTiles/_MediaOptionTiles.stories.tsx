import { userEvent } from '@test-utils/storybook-browser-events';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';
import { MediaOptionTiles } from './MediaOptionTiles';

export default { title: 'Components/MediaOptionTiles', component: MediaOptionTiles };

export const HostlessTilePaint = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div data-testid="tile-paint-probe">
      <style>{'[data-testid="tile-paint-probe"] label { transition: none }'}</style>
      <MediaOptionTiles
        name="aspect"
        groupLabel="Aspect ratio"
        value="square"
        onChange={() => undefined}
        options={[
          { value: 'square', labelText: 'Square', glyph: '□' },
          { value: 'wide', labelText: 'Wide', glyph: '▭' },
        ]}
      />
    </div>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const wrapper = within(canvasElement).getByTestId('tile-paint-probe');
    const canvas = within(wrapper);
    const legend = canvas.getByText('Aspect ratio').closest('legend')!;
    const unselected = canvas.getByRole('radio', { name: /Wide/ }).closest('label')!;
    const selected = canvas.getByRole('radio', { name: /Square/ }).closest('label')!;
    const read = () => {
      const style = getComputedStyle(unselected);
      return [getComputedStyle(legend).color, style.backgroundColor, style.borderTopColor, style.color];
    };
    const paint = readPresetStyles(read);
    expect(paint.defaultLookLight).toEqual(['oklch(0.145 0 0)', 'oklch(1 0 0)', 'oklch(0.922 0 0)', 'oklch(0.556 0 0)']);
    expect(paint.defaultLookDark).toEqual(['oklch(0.985 0 0)', 'oklch(0.205 0 0)', 'oklch(1 0 0 / 0.1)', 'oklch(0.708 0 0)']);
    expect(readPresetStyles(() => getComputedStyle(selected).borderTopWidth).defaultLookLight).toBe('1px');

    await userEvent.hover(unselected);
    expect(readPresetStyles(() => getComputedStyle(unselected).color).defaultLookLight).toBe('oklch(0.145 0 0)');
    await userEvent.unhover(unselected);
    for (const [name, value] of Object.entries({
      '--fn-fg': '#123456', '--fn-bg-surface': '#234567', '--fn-brd-gl': '#345678', '--fn-fg-light': '#456789',
    })) wrapper.style.setProperty(name, value);
    const hosted = readPresetStyles(read);
    expect(hosted.defaultLookLight).toEqual(hosted.designLanguageLight);
    expect(hosted.defaultLookDark).toEqual(hosted.designLanguageDark);
  },
};
