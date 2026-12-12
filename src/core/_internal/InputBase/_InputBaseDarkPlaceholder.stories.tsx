import { contrastRatio } from '@test-utils/contrast';
import { userEvent } from '@test-utils/storybook-browser-events';
import { withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import type { CSSProperties } from 'react';
import { expect, waitFor, within } from 'storybook/test';

import rcDarkTheme from '../../../../.storybook/rc-themes/direct-channel-dark.css?raw';
import { Input } from '../../Input/Input';
import { Textarea } from '../../Textarea/Textarea';

export default { title: 'Vanguard/InputBase/Dark placeholder contrast' };

type BrowserPage = typeof import('vitest/browser').page;

const readPixels = async (page: BrowserPage, field: HTMLElement) => {
  const image = new Image();
  image.src = `data:image/png;base64,${await page.screenshot({ element: field, save: false })}`;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext('2d')!;
  context.drawImage(image, 0, 0);
  return context.getImageData(0, 0, canvas.width, canvas.height);
};

const readGlyphContrast = async (page: BrowserPage, field: HTMLElement) => {
  const ink = await readPixels(page, field);
  field.setAttribute('data-hide-placeholder-ink', '');
  let backing: ImageData;
  try {
    backing = await readPixels(page, field);
  } finally {
    field.removeAttribute('data-hide-placeholder-ink');
  }
  expect([ink.width, ink.height]).toEqual([backing.width, backing.height]);

  let ratio = 1;
  let changedPixels = 0;
  for (let i = 0; i < ink.data.length; i += 4) {
    if (ink.data[i] === backing.data[i] && ink.data[i + 1] === backing.data[i + 1] &&
        ink.data[i + 2] === backing.data[i + 2]) continue;
    changedPixels++;
    ratio = Math.max(ratio, contrastRatio(
      [ink.data[i] / 255, ink.data[i + 1] / 255, ink.data[i + 2] / 255, 1],
      [backing.data[i] / 255, backing.data[i + 1] / 255, backing.data[i + 2] / 255, 1],
    ));
  }
  expect(changedPixels).toBeGreaterThan(20);
  return ratio;
};

const surfaces: { name: string; style?: CSSProperties }[] = [
  { name: 'Direct Channel' },
  {
    name: 'Local light surface in dark mode',
    style: { colorScheme: 'light', '--fn-bg': '#fff', '--fn-bg-surface': '#fff' } as CSSProperties,
  },
  {
    name: 'Partial host with only a weak placeholder token',
    style: {
      '--fn-bg': '#141c28',
      '--fn-bg-surface': '#18212f',
      '--fn-fg': 'initial',
      '--fn-fg-light': 'initial',
      '--fn-fg-lightest': '#506586',
    } as CSSProperties,
  },
];

export const VisibleDarkPlaceholderContrast = {
  globals: { theme: 'dark' },
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div data-testid="contrast-fields" style={{ maxWidth: 420 }}>
      <style>{rcDarkTheme}</style>
      <style>{`
        [data-testid="contrast-fields"] *,
        [data-testid="contrast-fields"] *::placeholder { transition: none !important; }
        [data-testid="contrast-fields"] input,
        [data-testid="contrast-fields"] textarea { caret-color: transparent; }
        [data-hide-placeholder-ink]::placeholder { -webkit-text-fill-color: transparent !important; }
      `}</style>
      {surfaces.map(({ name, style }) => (
        <section key={name} aria-label={name} style={{ backgroundColor: 'var(--fn-bg)', marginBottom: 8, ...style }}>
          <Input label="Input label" placeholder="Placeholder sample" />
          <Textarea label="Textarea label" placeholder="Placeholder sample" />
        </section>
      ))}
    </div>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const { page } = await import('vitest/browser');
    const canvas = within(canvasElement);
    const body = document.body;
    const previousLook = body.getAttribute('data-design-language');
    await waitFor(() => {
      expect(getComputedStyle(body).getPropertyValue('--fn-fg-light').trim()).not.toBe('');
      expect(document.documentElement).toHaveAttribute('data-color-scheme', 'dark');
    });
    await document.fonts.ready;

    try {
      for (const [mode, look] of [['classic', null], ['designLanguage', ''], ['default', 'shadcn']] as const) {
        if (look === null) body.removeAttribute('data-design-language');
        else body.setAttribute('data-design-language', look);

        for (const { name } of surfaces) {
          const fieldPair = within(canvas.getByRole('region', { name }));
          const input = fieldPair.getByRole('textbox', { name: /^Input label/ });
          const textarea = fieldPair.getByRole('textbox', { name: /^Textarea label/ });
          input.blur();
          expect.soft(getComputedStyle(input, '::placeholder').opacity, `${mode}, ${name}, resting Input`).toBe('0');
          expect.soft(await readGlyphContrast(page, textarea), `${mode}, ${name}, resting Textarea`).toBeGreaterThanOrEqual(4.5);

          await userEvent.click(input);
          expect(input).toHaveFocus();
          expect.soft(await readGlyphContrast(page, input), `${mode}, ${name}, focused Input`).toBeGreaterThanOrEqual(4.5);
        }
      }
    } finally {
      if (previousLook === null) body.removeAttribute('data-design-language');
      else body.setAttribute('data-design-language', previousLook);
    }
  },
};
