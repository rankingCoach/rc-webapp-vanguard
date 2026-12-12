import { page } from '@test-utils/storybook-browser-events';
import { withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import type { CSSProperties } from 'react';
import { expect, within } from 'storybook/test';

import { FontWeights, Text, TextTypes } from './Text';

export default { title: 'Vanguard/Text/Hostless typography', component: Text };

const render = () => (
  <div>
    <Text type={TextTypes.heading4} testId="heading">Heading</Text>
    <Text type={TextTypes.textIntro} testId="intro">Intro</Text>
    <Text testId="body">Paragraph</Text>
    <Text type={TextTypes.textHelp} fontWeight={FontWeights.medium} testId="label">Label</Text>
    <Text type={TextTypes.textCaption} testId="caption">Caption</Text>
    <Text color="var(--fn-fg-light)" testId="muted">Muted body</Text>
    <Text type={TextTypes.display1} testId="display">Display</Text>
  </div>
);

const items = ['heading', 'intro', 'body', 'label', 'caption', 'muted', 'display'] as const;
const systemSans = 'ui-sans-serif, system-ui, sans-serif';
const beforeEach = (look: string | null, scheme: 'light' | 'dark', hostless = false) => () => {
  const { body, documentElement: root } = document;
  const before = body.getAttribute('data-design-language');
  const previousScheme = root.getAttribute('data-color-scheme');
  const previousColorScheme = root.style.colorScheme;
  const restoreTheme = hostless ? withoutStorybookTheme() : undefined;
  if (look === null) body.removeAttribute('data-design-language');
  else body.setAttribute('data-design-language', look);
  root.setAttribute('data-color-scheme', scheme);
  root.style.colorScheme = scheme;

  return () => {
    restoreTheme?.();
    if (before === null) body.removeAttribute('data-design-language');
    else body.setAttribute('data-design-language', before);
    if (previousScheme === null) root.removeAttribute('data-color-scheme');
    else root.setAttribute('data-color-scheme', previousScheme);
    root.style.colorScheme = previousColorScheme;
  };
};

const measure = async (canvasElement: HTMLElement) => {
  await page.viewport(1280, 900);
  return items.map((item) => {
    const { fontFamily, fontSize, lineHeight, fontWeight, color } = getComputedStyle(within(canvasElement).getByTestId(item));
    return [fontFamily, fontSize, lineHeight, fontWeight, color];
  });
};

const hostless = (scheme: 'light' | 'dark') => ({
  globals: { theme: scheme },
  beforeEach: beforeEach('shadcn', scheme, true),
  render,
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const ink = scheme === 'dark' ? 'oklch(0.985 0 0)' : 'oklch(0.145 0 0)';
    const muted = scheme === 'dark' ? 'oklch(0.708 0 0)' : 'oklch(0.556 0 0)';
    await expect(await measure(canvasElement)).toEqual([
      [systemSans, '28px', '36px', '600', ink],
      [systemSans, '18px', '24px', '600', ink],
      [systemSans, '14px', '20px', '400', ink],
      [systemSans, '14px', '20px', '500', ink],
      [systemSans, '12px', '16px', '400', muted],
      [systemSans, '14px', '20px', '400', muted],
      [systemSans, '72px', '80px', '600', ink],
    ]);
  },
});

const legacy = (look: string | null, scheme: 'light' | 'dark', withoutHost = false) => ({
  globals: { theme: scheme },
  beforeEach: beforeEach(look, scheme, withoutHost),
  render,
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const family = withoutHost ? 'Times' : 'Inter, sans-serif';
    const headingFamily = withoutHost ? '"--theme-typeface"' : family;
    const hostedInk = scheme === 'dark' ? 'rgb(246, 249, 252)' : 'rgb(38, 51, 73)';
    const ink = withoutHost ? (scheme === 'dark' ? 'rgb(255, 255, 255)' : 'rgb(0, 0, 0)') : hostedInk;
    const muted = withoutHost ? ink : (scheme === 'dark' ? 'rgb(185, 197, 216)' : 'rgb(80, 101, 134)');
    await expect(await measure(canvasElement)).toEqual([
      [headingFamily, '28px', '36px', '400', ink],
      [family, '20px', '28px', '400', ink],
      [family, '16px', '28px', '400', ink],
      [family, '14px', '24px', '500', ink],
      [family, '12px', '16px', '400', ink],
      [family, '16px', '28px', '400', muted],
      [headingFamily, '72px', '80px', '400', ink],
    ]);
  },
});

export const HostlessLight = hostless('light');
export const HostlessDark = hostless('dark');
export const ClassicLight = legacy(null, 'light');
export const ClassicDark = legacy(null, 'dark');
export const DesignLanguageLight = legacy('', 'light');
export const DesignLanguageDark = legacy('', 'dark');

export const HostlessClassicLight = legacy(null, 'light', true);
export const HostlessClassicDark = legacy(null, 'dark', true);
export const HostlessDesignLanguageLight = legacy('', 'light', true);
export const HostlessDesignLanguageDark = legacy('', 'dark', true);

export const ShadcnWithHostOverrides = {
  globals: { theme: 'light' },
  beforeEach: beforeEach('shadcn', 'light', true),
  render: () => (
    <div style={{
      '--heading-typeface': 'Georgia, serif',
      '--heading-weight-bold': '650',
      '--heading-color': '#214365',
      '--text-typeface': 'monospace',
      '--theme-weight-regular': '450',
      '--text-color': '#19324b',
      '--fn-fg-light': '#54677a',
    } as CSSProperties}>
      {render()}
    </div>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const [heading, , body, , , muted] = await measure(canvasElement);
    await expect(heading).toEqual(['Georgia, serif', '28px', '36px', '650', 'rgb(33, 67, 101)']);
    await expect(body).toEqual(['monospace', '14px', '20px', '450', 'rgb(25, 50, 75)']);
    await expect(muted).toEqual(['monospace', '14px', '20px', '450', 'rgb(84, 103, 122)']);
  },
};
