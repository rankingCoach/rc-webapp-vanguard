import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';
import rootStyles from '../../../app-loaders/load-component/root-components.scss?inline';

const meta = { title: 'Vanguard/Root paper' } satisfies Meta;
export default meta;

export const PopupPaperPaint: StoryObj = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <style>{rootStyles}</style>
      <style>{'.MuiAutocomplete-paper { background-image: linear-gradient(white, black); }'}</style>
      <div className="MuiAutocomplete-paper" data-testid="autocomplete-paper">Autocomplete</div>
      <div className="MuiMenu-root">
        <div className="MuiPaper-root" data-testid="menu-paper">Menu</div>
      </div>
    </>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const papers = [canvas.getByTestId('autocomplete-paper'), canvas.getByTestId('menu-paper')];
    const read = () => papers.map((paper) => {
      const { backgroundColor, boxShadow } = getComputedStyle(paper);
      return { fill: backgroundColor, shadow: boxShadow };
    });
    const paint = readPresetStyles(read);
    const noTheme = { fill: 'rgba(0, 0, 0, 0)', shadow: 'none' };
    expect.soft(paint.designLanguageLight).toEqual([noTheme, noTheme]);
    expect.soft(paint.designLanguageDark).toEqual([noTheme, noTheme]);
    const overlay = readPresetStyles(() => getComputedStyle(papers[0]).backgroundImage);
    expect.soft(overlay.defaultLookLight).toContain('linear-gradient');
    expect.soft(overlay.defaultLookDark).toBe(overlay.designLanguageDark);
    for (const [result, fill] of [
      [paint.defaultLookLight, 'oklch(1 0 0)'],
      [paint.defaultLookDark, 'oklch(0.205 0 0)'],
    ] as const) {
      for (const paper of result) {
        expect.soft(paper.fill).toBe(fill);
        expect.soft(paper.shadow).toContain('color(srgb 0 0 0 / 0.1)');
      }
    }

    canvasElement.style.setProperty('--fn-bg-surface', 'rgb(141, 130, 120)');
    canvasElement.style.setProperty('--fn-shadow', 'red');
    try {
      const brand = readPresetStyles(read);
      for (const paper of [...brand.defaultLookLight, ...brand.defaultLookDark]) {
        expect.soft(paper.fill).toBe('rgb(141, 130, 120)');
        expect.soft(paper.shadow).toContain('color(srgb 1 0 0 / 0.1)');
      }
    } finally {
      canvasElement.style.removeProperty('--fn-bg-surface');
      canvasElement.style.removeProperty('--fn-shadow');
    }
  },
};
