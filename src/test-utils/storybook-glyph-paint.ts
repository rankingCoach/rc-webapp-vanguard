interface PaintPalette {
  name: string;
  tokens: Record<string, string>;
  lightOnly?: boolean;
}

const stock = {
  '--fn-bg': 'light-dark(#fff, #090d17)',
  '--fn-fg': 'light-dark(#263349, #f6f9fc)',
  '--fn-fg-cta': 'light-dark(#0062ff, #6db3ff)',
  '--button-secondary-hover-background-color': 'light-dark(#f6f9fc, #01040b)',
  '--button-secondary-hover-text-color': 'light-dark(#0062ff, #6db3ff)',
  '--i100': 'light-dark(#e5f6ff, #0e3376)',
};

const palettes: PaintPalette[] = [
  { name: 'hostless', tokens: {} },
  { name: 'Storybook', tokens: stock },
  {
    name: 'Direct Channel shipped',
    lightOnly: true,
    tokens: {
      ...stock,
      '--fn-bg': '#fff',
      '--fn-fg': '#263349',
      '--fn-fg-cta': '#006a85',
      '--button-secondary-hover-background-color': '#f6f9fc',
      '--button-secondary-hover-text-color': '#006a85',
      '--i100': '#e5f6ff',
    },
  },
  {
    name: 'Direct Channel dark-enabled',
    tokens: {
      ...stock,
      '--fn-fg-cta': 'light-dark(#006a85, #83c2da)',
      '--button-secondary-hover-text-color': 'light-dark(#006a85, #83c2da)',
    },
  },
];

/** Relevant tokens from the stock palette and both Direct Channel theme builds. */
export async function forEachPaintPalette(surface: HTMLElement, check: (fixtureName: string) => Promise<void>) {
  const { body, documentElement } = surface.ownerDocument;
  const previousLook = body.getAttribute('data-design-language');
  const previousScheme = documentElement.getAttribute('data-color-scheme');
  const previousStyle = surface.getAttribute('style');

  const restore = (element: HTMLElement, name: string, value: string | null) => {
    if (value === null) element.removeAttribute(name);
    else element.setAttribute(name, value);
  };

  try {
    body.setAttribute('data-design-language', 'default');
    for (const { name, tokens, lightOnly } of palettes) {
      for (const scheme of ['light', 'dark']) {
        documentElement.setAttribute('data-color-scheme', scheme);
        const localScheme = lightOnly ? 'light' : scheme;
        restore(surface, 'style', previousStyle);
        surface.style.colorScheme = localScheme;
        // A card owns its surface independently of the page background token.
        surface.style.backgroundColor = localScheme === 'light' ? '#fff' : '#18212f';
        surface.style.color = 'var(--fn-fg, var(--vgk-role-fg))';
        for (const [token, value] of Object.entries(tokens)) surface.style.setProperty(token, value);
        await check(`${name} / ${scheme}`);
      }
    }
  } finally {
    restore(body, 'data-design-language', previousLook);
    restore(documentElement, 'data-color-scheme', previousScheme);
    restore(surface, 'style', previousStyle);
  }
}

function luminance(pixels: Uint8ClampedArray, index: number) {
  const linear = (value: number) => {
    const channel = value / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(pixels[index]) + 0.7152 * linear(pixels[index + 1]) + 0.0722 * linear(pixels[index + 2]);
}

async function screenshotPixels(label: HTMLElement) {
  const { page } = await import('vitest/browser');
  const png = await page.screenshot({ element: label, save: false });
  const image = new Image();
  image.src = `data:image/png;base64,${png}`;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext('2d')!;
  context.drawImage(image, 0, 0);
  return context.getImageData(0, 0, canvas.width, canvas.height).data;
}

/** Sample rendered glyphs against the same pixels with the text paint suppressed. */
export async function renderedGlyphContrast(label: HTMLElement) {
  const visible = await screenshotPixels(label);
  const inline = label.getAttribute('style');

  try {
    label.style.setProperty('-webkit-text-fill-color', 'transparent', 'important');
    label.style.setProperty('text-shadow', 'none', 'important');
    const backing = await screenshotPixels(label);
    if (visible.length !== backing.length) throw new Error('Label changed size between captures');

    let contrast = 1;
    for (let index = 0; index < visible.length; index += 4) {
      const foreground = luminance(visible, index);
      const background = luminance(backing, index);
      contrast = Math.max(contrast, (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05));
    }
    return contrast;
  } finally {
    if (inline === null) label.removeAttribute('style');
    else label.setAttribute('style', inline);
  }
}
