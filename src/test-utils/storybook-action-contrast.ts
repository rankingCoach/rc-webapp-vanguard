import { expect } from 'storybook/test';
import { userEvent } from './storybook-browser-events';
import { forEachPaintPalette, renderedGlyphContrast } from './storybook-glyph-paint';

export async function expectActionContrast(
  surface: HTMLElement,
  button: HTMLElement,
  label: HTMLElement,
  { oppositeSurface = false }: { oppositeSurface?: boolean } = {},
) {
  const failures: string[] = [];
  button.style.transition = 'none';
  label.style.transition = 'none';
  await forEachPaintPalette(surface, async (fixture) => {
    const direct = fixture.startsWith('Direct Channel');
    const shipped = fixture.startsWith('Direct Channel shipped');
    if (!fixture.startsWith('hostless')) {
      const pairs = {
        '--e500': shipped ? '#f44034' : 'light-dark(#f44034, #ff5242)',
        '--p400': direct ? '#51a5c1' : '#358cff',
        '--n700': '#263349',
        '--n900': '#01040b',
        '--fn-fg-on-dark': '#fff',
        '--fn-bg-surface': shipped ? '#fff' : 'light-dark(#fff, #18212f)',
        '--button-default-text-color': direct ? (shipped ? '#006a85' : 'light-dark(#006a85, #83c2da)') : 'light-dark(#0062ff, #6db3ff)',
        '--button-default-hover-text-color': direct ? (shipped ? '#00495d' : 'light-dark(#00495d, #51a5c1)') : 'light-dark(#00369e, #358cff)',
        '--button-default-hover-background-color': 'rgba(185, 197, 216, 0.12)',
      };
      for (const [token, value] of Object.entries(pairs)) surface.style.setProperty(token, value);
    }

    if (oppositeSurface) {
      // Keep the host on its existing scheme. Only this card opts into the other surface and ink.
      const dark = surface.style.colorScheme === 'light';
      surface.style.backgroundColor = dark ? '#18212f' : '#fff';
      surface.style.color = dark ? '#fff' : '#263349';
      await userEvent.unhover(button);
      const rest = await renderedGlyphContrast(label);
      if (rest < 4.5) failures.push(`${fixture}: local resting label ${rest.toFixed(2)}:1`);
      const ink = getComputedStyle(label).color;
      const localInk = getComputedStyle(surface).color;
      if (ink !== localInk) failures.push(`${fixture}: resting ink ${ink}, expected ${localInk}`);
    }

    await userEvent.hover(button);
    expect(button.matches(':hover')).toBe(true);
    if (oppositeSurface && getComputedStyle(label).color !== getComputedStyle(surface).color) {
      failures.push(`${fixture}: hover ink ${getComputedStyle(label).color}, expected ${getComputedStyle(surface).color}`);
    }
    const hover = await renderedGlyphContrast(label);
    if (hover < 4.5) failures.push(`${fixture}: hovered label ${hover.toFixed(2)}:1`);

    await userEvent.unhover(button);
    button.focus({ preventScroll: true });
    await userEvent.keyboard('[Space>]');
    try {
      expect(button.matches(':active')).toBe(true);
      if (oppositeSurface && getComputedStyle(label).color !== getComputedStyle(surface).color) {
        failures.push(`${fixture}: press ink ${getComputedStyle(label).color}, expected ${getComputedStyle(surface).color}`);
      }
      const active = await renderedGlyphContrast(label);
      if (active < 4.5) failures.push(`${fixture}: pressed label ${active.toFixed(2)}:1`);
    } finally {
      await userEvent.keyboard('[/Space]');
      button.blur();
    }
  });
  expect(failures, 'Rendered label contrast below 4.5:1').toEqual([]);
}
