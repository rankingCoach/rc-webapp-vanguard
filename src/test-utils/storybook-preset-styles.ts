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
/** Disable Storybook's host theme while probing the library's own fallback styles. */
export const withoutStorybookTheme = () => {
  const themes = Array.from(document.styleSheets).filter(({ ownerNode }) =>
    ownerNode instanceof Element &&
    (ownerNode.getAttribute('data-vite-dev-id') ?? '').includes('/.storybook/theming.css'),
  );
  const restore = themes.map((sheet) => {
    const disabled = sheet.disabled;
    sheet.disabled = true;
    return () => { sheet.disabled = disabled; };
  });
  return () => restore.forEach((reenable) => reenable());
};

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
