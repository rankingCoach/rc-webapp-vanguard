import { expect } from 'storybook/test';
import { userEvent } from './storybook-browser-events';
import { forEachPaintPalette, renderedGlyphContrast } from './storybook-glyph-paint';

export async function expectActionContrast(
  surface: HTMLElement,
  button: HTMLElement,
  label: HTMLElement,
  { localSurface }: { localSurface?: 'opposite' | 'nearThreshold' } = {},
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

    let restContrast: number | undefined;
    let restShadow: string | undefined;
    let restFill: string | undefined;
    if (localSurface === 'nearThreshold') {
      surface.style.backgroundColor = '#fff';
      surface.style.color = '#767676';
      if (!fixture.startsWith('hostless')) {
        surface.style.setProperty('--fn-fg', '#767676');
        surface.style.setProperty('--i100', '#fff');
      }
    }
    if (localSurface === 'opposite') {
      // Keep the host on its existing scheme. Only this card opts into the other surface and ink.
      const dark = surface.style.colorScheme === 'light';
      surface.style.backgroundColor = dark ? '#18212f' : '#fff';
      surface.style.color = dark ? '#fff' : '#263349';
    }
    if (localSurface) {
      await userEvent.unhover(button);
      const rest = await renderedGlyphContrast(label);
      restContrast = rest;
      const restPaint = getComputedStyle(button);
      restShadow = restPaint.boxShadow;
      restFill = restPaint.backgroundColor;
      if (rest < 4.5) failures.push(`${fixture}: local resting label ${rest.toFixed(2)}:1`);
      const ink = getComputedStyle(label).color;
      const localInk = getComputedStyle(surface).color;
      if (ink !== localInk) failures.push(`${fixture}: resting ink ${ink}, expected ${localInk}`);
    }

    await userEvent.hover(button);
    expect(button.matches(':hover')).toBe(true);
    if (localSurface === 'nearThreshold') {
      const hoverPaint = getComputedStyle(button);
      expect(hoverPaint.boxShadow, `${fixture}: hover shadow`).toBe(restShadow);
      expect(hoverPaint.backgroundColor, `${fixture}: hover fill`).toBe(restFill);
    }
    if (localSurface && getComputedStyle(label).color !== getComputedStyle(surface).color) {
      failures.push(`${fixture}: hover ink ${getComputedStyle(label).color}, expected ${getComputedStyle(surface).color}`);
    }
    const hover = await renderedGlyphContrast(label);
    if (hover < 4.5) failures.push(`${fixture}: hovered label ${hover.toFixed(2)}:1`);
    if (restContrast !== undefined && hover < restContrast) {
      failures.push(`${fixture}: hover reduced contrast from ${restContrast.toFixed(2)}:1 to ${hover.toFixed(2)}:1`);
    }

    await userEvent.unhover(button);
    button.focus({ preventScroll: true });
    await userEvent.keyboard('[Space>]');
    try {
      expect(button.matches(':active')).toBe(true);
      if (localSurface === 'nearThreshold') {
        expect(getComputedStyle(button).backgroundColor, `${fixture}: press fill`).toBe(restFill);
      }
      if (localSurface && getComputedStyle(label).color !== getComputedStyle(surface).color) {
        failures.push(`${fixture}: press ink ${getComputedStyle(label).color}, expected ${getComputedStyle(surface).color}`);
      }
      const active = await renderedGlyphContrast(label);
      if (active < 4.5) failures.push(`${fixture}: pressed label ${active.toFixed(2)}:1`);
      if (restContrast !== undefined && active < restContrast) {
        failures.push(`${fixture}: press reduced contrast from ${restContrast.toFixed(2)}:1 to ${active.toFixed(2)}:1`);
      }
    } finally {
      await userEvent.keyboard('[/Space]');
      button.blur();
    }
  });
  expect(failures, 'Rendered label contrast or local ink changed').toEqual([]);
}

export async function expectActionFocusShadow(surface: HTMLElement, button: HTMLElement) {
  const { body, head } = surface.ownerDocument;
  const previousLook = body.getAttribute('data-design-language');
  const previousTransition = button.style.transition;
  const before = document.createElement('button');
  const hostStyles = document.createElement('style');
  const expected = 'rgb(160, 0, 80) 0px 0px 0px 3px';
  hostStyles.textContent = `
    body[data-design-language] .host-focus-shadow [data-slot="button"]:focus-visible {
      outline: none !important;
      box-shadow: 0 0 0 3px #a00050;
    }`;
  surface.prepend(before);
  surface.classList.add('host-focus-shadow');
  body.setAttribute('data-design-language', 'default');
  button.style.transition = 'none';
  try {
    for (const order of ['consumer first', 'consumer last']) {
      if (order === 'consumer first') head.prepend(hostStyles);
      else head.append(hostStyles);
      await userEvent.unhover(button);
      before.focus();
      await userEvent.tab();
      expect(button).toHaveFocus();
      expect(button.matches(':focus-visible')).toBe(true);
      expect(getComputedStyle(button).boxShadow).toBe(expected);
      await userEvent.hover(button);
      expect(button.matches(':focus-visible')).toBe(true);
      expect(button.matches(':hover')).toBe(true);
      expect(getComputedStyle(button).boxShadow, order).toBe(expected);
    }
  } finally {
    hostStyles.remove();
    before.remove();
    surface.classList.remove('host-focus-shadow');
    button.style.transition = previousTransition;
    if (previousLook === null) body.removeAttribute('data-design-language');
    else body.setAttribute('data-design-language', previousLook);
  }
}
