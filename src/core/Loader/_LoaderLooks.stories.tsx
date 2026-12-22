import type { Meta, StoryObj } from '@storybook/react-vite';
import { expectClassicPaint, useLook, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import type { CSSProperties } from 'react';
import { expect, waitFor } from 'storybook/test';
import { Loader } from './Loader';

/** The accepted full-screen loader (review point 13) in Classic, the design language that equals it, and the default look. */
const meta: Meta<typeof Loader> = {
  title: 'Vanguard/Loader/Looks',
  component: Loader,
  args: { loading: true },
  render: (args) => (
    <div data-testid="page">
      <button type="button" style={{ position: 'fixed', top: 40, left: 40 }}>
        Behind the veil
      </button>
      <Loader {...args} />
      <span data-testid="paint" />
    </div>
  ),
};
export default meta;
type Story = StoryObj<typeof Loader>;

type Scheme = 'light' | 'dark';
type Paint = { veil: string; disc: string; track: string; accent: string; shadow: string };

const attribute = 'data-design-language';
const classic = () => {
  const previous = document.body.getAttribute(attribute);
  document.body.removeAttribute(attribute);
  return () => {
    if (previous !== null) document.body.setAttribute(attribute, previous);
  };
};
const hostless = (look: () => () => void) => () => {
  const restoreLook = look();
  const restoreTheme = withoutStorybookTheme();
  return () => {
    restoreTheme();
    restoreLook();
  };
};

const find = (canvasElement: HTMLElement) => {
  const veil = canvasElement.querySelector<HTMLElement>('[data-slot="loader"]')!;
  const disc = veil.querySelector<HTMLElement>('.uil-ring-css')!;
  return {
    page: canvasElement.querySelector<HTMLElement>('[data-testid="page"]')!,
    veil,
    disc,
    ring: disc.firstElementChild as HTMLElement,
  };
};

const isScheme = (scheme: Scheme) =>
  waitFor(() => expect(document.documentElement).toHaveAttribute('data-color-scheme', scheme));

/** Holds the fade and the spinner at one moment, so boxes and opacity do not depend on when they are read. */
const freeze = (canvasElement: HTMLElement, time = 0) => {
  for (const animation of canvasElement.getAnimations({ subtree: true })) {
    animation.pause();
    animation.currentTime = time;
  }
};

/** What the browser computes for the given CSS value. */
const computed = (canvasElement: HTMLElement, property: 'backgroundColor' | 'boxShadow', value: string) => {
  const probe = canvasElement.querySelector<HTMLElement>('[data-testid="paint"]')!;
  probe.style[property] = value;
  const result = getComputedStyle(probe)[property];
  probe.removeAttribute('style');
  return result;
};
const popShadow = (color: string) =>
  `0 12px 40px color-mix(in srgb, ${color} 16%, transparent), 0 2px 6px color-mix(in srgb, ${color} 7%, transparent)`;

const expectShape = async (canvasElement: HTMLElement) => {
  const { veil, disc, ring } = find(canvasElement);
  freeze(canvasElement);
  const fade = getComputedStyle(veil);
  await expect(fade.backdropFilter).toBe('blur(2px)');
  await expect([fade.animationDuration, fade.animationDelay]).toEqual(['0.2s', '0.15s']);
  const [page, outer, inner] = [veil, disc, ring].map((element) => element.getBoundingClientRect());
  await expect([page.width, page.height]).toEqual([document.documentElement.clientWidth, window.innerHeight]);
  await expect([outer.width, outer.height, getComputedStyle(disc).borderRadius]).toEqual([64, 64, '50%']);
  await expect(outer.x + 32).toBeCloseTo(page.width / 2, 0);
  await expect(outer.y + 32).toBeCloseTo(page.height / 2, 0);
  await expect([inner.width, inner.height, inner.x - outer.x, inner.y - outer.y]).toEqual([28, 28, 18, 18]);
  await expect([getComputedStyle(ring).borderWidth, getComputedStyle(ring).borderRadius]).toEqual(['3px', '50%']);
};

const expectPaint = async (canvasElement: HTMLElement, expected: Paint) => {
  const { veil, disc, ring } = find(canvasElement);
  await expect(getComputedStyle(veil).backgroundColor).toBe(
    computed(canvasElement, 'backgroundColor', `color-mix(in srgb, ${expected.veil} 45%, transparent)`),
  );
  await expect(getComputedStyle(disc).backgroundColor).toBe(computed(canvasElement, 'backgroundColor', expected.disc));
  await expect(getComputedStyle(disc).boxShadow).toBe(computed(canvasElement, 'boxShadow', popShadow(expected.shadow)));
  const { borderTopColor, borderRightColor, borderBottomColor, borderLeftColor } = getComputedStyle(ring);
  await expect(borderTopColor).toBe(computed(canvasElement, 'backgroundColor', expected.accent));
  const track = computed(canvasElement, 'backgroundColor', expected.track);
  await expect([borderRightColor, borderBottomColor, borderLeftColor]).toEqual([track, track, track]);
};

const accepted =
  (scheme: Scheme, expected: Paint): Story['play'] =>
  async ({ canvasElement }) => {
    await isScheme(scheme);
    await expectShape(canvasElement);
    await expectPaint(canvasElement, expected);
    // The empty attribute paints the same loader, down to every computed style.
    await expectClassicPaint(find(canvasElement).veil.parentElement!, scheme);
  };

/** White veil and disc, hairline track, the theme's accent. */
export const ClassicLight: Story = {
  beforeEach: classic,
  play: accepted('light', { veil: '#ffffff', disc: '#ffffff', track: '#e6eaf0', accent: '#0062ff', shadow: '#01040b' }),
};

/** The dark pair. The theme's hairline has the colour of its dark surface, so only the accent arc shows on the disc. */
export const ClassicDark: Story = {
  beforeEach: classic,
  globals: { theme: 'dark' },
  play: accepted('dark', { veil: '#18212f', disc: '#18212f', track: '#18212f', accent: '#0062ff', shadow: '#ffffff' }),
};

export const ClassicHostlessLight: Story = {
  beforeEach: hostless(classic),
  play: accepted('light', { veil: '#ffffff', disc: '#ffffff', track: '#e6eaf0', accent: '#006a85', shadow: '#01040b' }),
};

export const ClassicHostlessDark: Story = {
  beforeEach: hostless(classic),
  globals: { theme: 'dark' },
  play: accepted('dark', { veil: '#18212f', disc: '#18212f', track: '#263349', accent: '#358cff', shadow: '#ffffff' }),
};

const brand = {
  '--fn-shadow': '#123456',
  '--fn-shadow-rgb': '18, 52, 86',
  '--fn-bg-surface': '#fff4e0',
  '--fn-divider-gl': '#ddccbb',
  '--p500': '#990099',
} as CSSProperties;

/** A brand's surface, hairline, accent and shadow colour reach the disc and the ring, but never the veil. */
export const ClassicBrandColours: Story = {
  beforeEach: classic,
  render: (args) => (
    <div style={brand}>
      <Loader {...args} />
      <span data-testid="paint" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    await isScheme('light');
    await expectPaint(canvasElement, {
      veil: '#ffffff',
      disc: '#fff4e0',
      track: '#ddccbb',
      accent: '#990099',
      shadow: '#123456',
    });
  },
};

/** The veil takes the clicks from its first frame, while it is still invisible. */
export const BlocksClicksAtOnce: Story = {
  beforeEach: classic,
  play: async ({ canvasElement }) => {
    const { veil, page } = find(canvasElement);
    const button = page.querySelector('button')!.getBoundingClientRect();
    for (const look of [null, '']) {
      if (look !== null) document.body.setAttribute(attribute, look);
      for (const moment of [0, 100]) {
        freeze(canvasElement, moment);
        await expect(getComputedStyle(veil).opacity).toBe('0');
        await expect(document.elementFromPoint(button.x + button.width / 2, button.y + button.height / 2)).toBe(veil);
      }
    }
    document.body.removeAttribute(attribute);
    freeze(canvasElement, 350);
    await expect(getComputedStyle(veil).opacity).toBe('1');
  },
};

/** The `prefers-reduced-motion` rules of the loader. A story cannot switch the browser's setting, so it applies them. */
const reducedMotionRules = () => {
  const found: CSSMediaRule[] = [];
  const walk = (rules: CSSRuleList) => {
    for (const rule of rules) {
      if (
        rule instanceof CSSMediaRule &&
        rule.media.mediaText.includes('prefers-reduced-motion: reduce') &&
        rule.cssText.includes('.uil-ring-css')
      )
        found.push(rule);
      else if ('cssRules' in rule) walk(rule.cssRules as CSSRuleList);
    }
  };
  for (const sheet of document.styleSheets) walk(sheet.cssRules);
  return found;
};

/** With reduced motion one turn takes 2s instead of 1s, in every look. */
export const ReducedMotion: Story = {
  beforeEach: classic,
  play: async ({ canvasElement }) => {
    const { ring } = find(canvasElement);
    const turn = () => getComputedStyle(ring).animationDuration;
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) await expect(turn()).toBe('1s');
    const rules = reducedMotionRules();
    await expect(rules.length).toBeGreaterThan(0);
    const media = rules.map((rule) => rule.media.mediaText);
    try {
      for (const rule of rules) rule.media.mediaText = 'all';
      for (const look of [null, '', 'default']) {
        if (look === null) document.body.removeAttribute(attribute);
        else document.body.setAttribute(attribute, look);
        await expect(turn(), look ?? 'classic').toBe('2s');
      }
    } finally {
      rules.forEach((rule, index) => {
        rule.media.mediaText = media[index];
      });
      document.body.removeAttribute(attribute);
    }
  },
};

const defaultLook =
  (scheme: Scheme, themed: string, own: string): Story['play'] =>
  async ({ canvasElement }) => {
    await isScheme(scheme);
    await expectShape(canvasElement);
    const { page, veil, disc } = find(canvasElement);
    const veilOf = (color: string) =>
      computed(canvasElement, 'backgroundColor', `color-mix(in srgb, ${color} 45%, transparent)`);
    await expect(getComputedStyle(disc).boxShadow).toBe(computed(canvasElement, 'boxShadow', 'var(--vgk-role-sh-pop)'));
    await expect(getComputedStyle(veil).backgroundColor).toBe(veilOf(themed));
    page.style.setProperty('--fn-shadow', '#123456');
    await expect(getComputedStyle(veil).backgroundColor).toBe(veilOf('#123456'));
    page.style.setProperty('--fn-shadow', 'initial');
    await expect(getComputedStyle(veil).backgroundColor).toBe(veilOf(own));
    page.style.removeProperty('--fn-shadow');
  };

/** The default look keeps its own veil: the theme's shadow colour, or black without one. */
export const DefaultLook: Story = {
  beforeEach: useLook('default'),
  play: defaultLook('light', '#01040b', 'oklch(0 0 0)'),
};

export const DefaultLookDark: Story = {
  beforeEach: useLook('default'),
  globals: { theme: 'dark' },
  play: defaultLook('dark', '#ffffff', 'oklch(0.145 0 0)'),
};
