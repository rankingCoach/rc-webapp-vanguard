import { expect } from 'storybook/test';

/** Measure the same mounted story in both preview looks and colour schemes. */
export const readPresetStyles = <T>(read: () => T) => {
  const { body, documentElement: root } = document;
  const previousLook = body.getAttribute('data-design-language');
  const previousScheme = root.getAttribute('data-color-scheme');
  const previousColorScheme = root.style.colorScheme;
  const measure = (look: string, scheme: 'light' | 'dark') => {
    body.setAttribute('data-design-language', look);
    root.setAttribute('data-color-scheme', scheme);
    root.style.colorScheme = scheme;
    return read();
  };
  try {
    return {
      designLanguageLight: measure('', 'light'),
      designLanguageDark: measure('', 'dark'),
      defaultLookLight: measure('default', 'light'),
      defaultLookDark: measure('default', 'dark'),
    };
  } finally {
    if (previousLook === null) body.removeAttribute('data-design-language');
    else body.setAttribute('data-design-language', previousLook);
    if (previousScheme === null) root.removeAttribute('data-color-scheme');
    else root.setAttribute('data-color-scheme', previousScheme);
    root.style.colorScheme = previousColorScheme;
  }
};

/** The same measurement for components whose props depend on the look: it waits for React after each switch. */
export const readRenderedPresetStyles = async <T>(read: () => T) => {
  const { body, documentElement: root } = document;
  const previousLook = body.getAttribute('data-design-language');
  const previousScheme = root.getAttribute('data-color-scheme');
  const previousColorScheme = root.style.colorScheme;
  const measure = async (look: string, scheme: 'light' | 'dark') => {
    body.setAttribute('data-design-language', look);
    root.setAttribute('data-color-scheme', scheme);
    root.style.colorScheme = scheme;
    await new Promise((resolve) => setTimeout(resolve));
    return read();
  };
  try {
    return {
      designLanguageLight: await measure('', 'light'),
      designLanguageDark: await measure('', 'dark'),
      defaultLookLight: await measure('default', 'light'),
      defaultLookDark: await measure('default', 'dark'),
    };
  } finally {
    if (previousLook === null) body.removeAttribute('data-design-language');
    else body.setAttribute('data-design-language', previousLook);
    if (previousScheme === null) root.removeAttribute('data-color-scheme');
    else root.setAttribute('data-color-scheme', previousScheme);
    root.style.colorScheme = previousColorScheme;
  }
};

/** Disable Storybook's host theme while probing the library's own fallback styles. */
export const withoutStorybookTheme = () => {
  const themes = Array.from(document.styleSheets).filter(({ ownerNode }) =>
    ownerNode instanceof Element &&
    (ownerNode.getAttribute('data-vite-dev-id') ?? '').includes('/.storybook/theming.css'),
  );
  // A docs page mounts several stories in one document and their cleanups run in no fixed order, so each sheet
  // counts its holders: the state from before the first one comes back only when the last one lets go.
  for (const sheet of themes) {
    const hold = themeHolds.get(sheet) ?? { count: 0, disabled: sheet.disabled };
    hold.count += 1;
    themeHolds.set(sheet, hold);
    sheet.disabled = true;
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    for (const sheet of themes) {
      const hold = themeHolds.get(sheet);
      if (!hold) continue;
      hold.count -= 1;
      if (hold.count > 0) continue;
      themeHolds.delete(sheet);
      sheet.disabled = hold.disabled;
    }
  };
};
const themeHolds = new WeakMap<CSSStyleSheet, { count: number; disabled: boolean }>();

/** Probe classic and both opted-in presets on the same focused element. */
export const expectFocusOutlineInEveryLook = (element: HTMLElement) => {
  expect(element).toHaveFocus();
  expect(element.matches(':focus-visible')).toBe(true);
  element.style.transition = 'none';
  const read = () => {
    const { outlineStyle, outlineWidth, outlineColor } = getComputedStyle(element);
    return [outlineStyle, outlineWidth, outlineColor];
  };
  const paints = Object.values(readPresetStyles(read));
  const previousLook = document.body.getAttribute('data-design-language');
  document.body.removeAttribute('data-design-language');
  try {
    paints.push(read());
  } finally {
    if (previousLook !== null) document.body.setAttribute('data-design-language', previousLook);
  }
  for (const [style, width, color] of paints) {
    expect(style).toBe('solid');
    expect(parseFloat(width)).toBeGreaterThan(0);
    expect(color).not.toBe('rgba(0, 0, 0, 0)');
  }
};

const lookAttribute = 'data-design-language';
/** `null` is Classic (no attribute), `''` the design language and `'default'` the default look. */
const setLook = (look: string | null) => {
  if (look === null) document.body.removeAttribute(lookAttribute);
  else document.body.setAttribute(lookAttribute, look);
};

/** A story's `beforeEach`: shows it in one look and puts the previous look back. */
export const useLook = (look: string) => () => {
  const previous = document.body.getAttribute(lookAttribute);
  setLook(look);
  return () => setLook(previous);
};

/** Every computed style of the scope, its descendants and their `::before` and `::after`. */
const readPaint = (scope: HTMLElement) =>
  [scope, ...scope.querySelectorAll<HTMLElement>('*')].flatMap((element) =>
    [null, '::before', '::after'].flatMap((pseudo) => {
      const css = getComputedStyle(element, pseudo);
      if (pseudo && css.content === 'none') return [];
      const part = `${element.getAttribute('class') ?? element.tagName}${pseudo ?? ''}`;
      return [...css]
        .filter((name) => !name.startsWith('--'))
        .map((name) => `${part} ${name}: ${css.getPropertyValue(name)}`);
    }),
  );

/** Components that read the look in React follow the attribute through an observer, so they need a moment to render. */
const settle = async () => {
  await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
  // A web font that arrives between two reads changes the text widths.
  await document.fonts.ready;
};

/** Icons and pictures load after the text and render nothing until then: wait until no element is added for 150 ms. */
const loaded = (scope: HTMLElement) =>
  new Promise<void>((resolve) => {
    const finish = () => {
      observer.disconnect();
      clearTimeout(limit);
      resolve();
    };
    let quiet = setTimeout(finish, 150);
    const limit = setTimeout(finish, 3000);
    const observer = new MutationObserver(() => {
      clearTimeout(quiet);
      quiet = setTimeout(finish, 150);
    });
    observer.observe(scope, { childList: true, subtree: true });
  });

/** The scope, as it is now (hovered, focused, ...), paints the same under the empty attribute as in Classic. */
export const expectClassicPaint = async (scope: HTMLElement, state: string) => {
  await loaded(scope);
  const previous = document.body.getAttribute(lookAttribute);
  try {
    if (previous !== '') setLook('');
    await settle();
    const designLanguage = readPaint(scope);
    setLook(null);
    await settle();
    const classic = readPaint(scope);
    await expect(designLanguage.length, state).toBeGreaterThan(0);
    await expect(designLanguage.length, state).toBe(classic.length);
    // Only the differences reach `expect`: Storybook records every argument, and the full lists make the story slow.
    await expect(
      classic.filter((line, index) => line !== designLanguage[index]),
      state,
    ).toEqual([]);
  } finally {
    setLook(previous);
  }
};
