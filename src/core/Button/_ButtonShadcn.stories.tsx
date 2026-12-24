import type { CSSProperties } from 'react';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, fn, waitFor, within } from 'storybook/test';
import { userEvent } from '@test-utils/storybook-browser-events';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Button, ButtonSizes, ButtonTextColors, ButtonTypes } from './Button';

export default { title: 'Vanguard/Button/Shadcn Preset', component: Button };

const useLook = (value: string | null) => () => {
  const { body } = document;
  const previous = body.getAttribute('data-design-language');
  if (value === null) body.removeAttribute('data-design-language');
  else body.setAttribute('data-design-language', value);
  return () => {
    if (previous === null) body.removeAttribute('data-design-language');
    else body.setAttribute('data-design-language', previous);
  };
};

const themeVars = [
  'primary-background-color',
  'primary-text-color',
  'primary-border-color',
  'primary-hover-background-color',
  'primary-hover-text-color',
  'primary-hover-border-color',
  'primary-focus-outline-color',
  'default-focus-outline-color',
  'muted-focus-outline-color',
  'secondary-background-color',
  'secondary-text-color',
  'secondary-border-color',
  'secondary-hover-background-color',
  'secondary-hover-text-color',
  'secondary-hover-border-color',
  'secondary-focus-border-color',
  'default-background-color',
  'default-text-color',
  'default-border-color',
  'default-hover-background-color',
  'default-hover-text-color',
  'default-hover-border-color',
  'muted-background-color',
  'muted-text-color',
  'muted-hover-background-color',
  'muted-blend-mode',
];
const fallbackStyle = {
  ...Object.fromEntries(themeVars.map((name) => [`--button-${name}`, 'initial'])),
  '--buttons-border-radius': 'initial',
  '--button-corner-shape': 'initial',
  '--fn-fg': 'initial',
  display: 'flex',
  alignItems: 'center',
  gap: 12,
} as CSSProperties;

const Matrix = ({ fallback = false }: { fallback?: boolean }) => (
  <div style={fallback ? fallbackStyle : { display: 'flex', alignItems: 'center', gap: 12 }}>
    <Button type={ButtonTypes.primary} icon={IconNames.add}>
      Primary
    </Button>
    <Button type={ButtonTypes.muted}>Muted</Button>
    <Button type={ButtonTypes.secondary}>Outline</Button>
    <Button type={ButtonTypes.default}>Link</Button>
    <Button type={ButtonTypes.default} textColor={ButtonTextColors.neutral}>
      Ghost
    </Button>
    <Button size={ButtonSizes.small} icon={IconNames.add}>Small</Button>
    <Button size={ButtonSizes.large}>Large</Button>
    <Button size={ButtonSizes.extraLarge}>Extra large</Button>
  </div>
);

const paint = (node: HTMLElement, value: string) => {
  const probe = document.createElement('span');
  probe.style.color = value;
  node.append(probe);
  const color = getComputedStyle(probe).color;
  probe.remove();
  return color;
};
const byButton = (canvas: HTMLElement, name: string) => within(canvas).getByRole('button', { name });
const label = (button: HTMLElement) => button.querySelector<HTMLElement>('[data-slot="text"]')!;
const contentGap = (button: HTMLElement) => getComputedStyle(label(button).parentElement!).gap;

export const DesignLanguageReference = {
  beforeEach: useLook(''),
  globals: { theme: 'light' },
  render: () => <Matrix />,
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const button = byButton(canvasElement, 'Primary');
    const outline = byButton(canvasElement, 'Outline');
    const muted = byButton(canvasElement, 'Muted');
    const link = byButton(canvasElement, 'Link');
    const desktop = window.innerWidth > 767;
    await expect(getComputedStyle(button).backgroundColor).toBe('rgb(0, 98, 255)');
    await expect(getComputedStyle(label(button)).color).toBe('rgb(255, 255, 255)');
    await expect(getComputedStyle(button).borderRadius).toBe('4px');
    await expect(contentGap(byButton(canvasElement, 'Small'))).toBe('4px');
    await expect(getComputedStyle(outline).backgroundColor).toBe('rgb(255, 255, 255)');
    await expect(getComputedStyle(outline).borderTopColor).toBe('rgb(185, 197, 216)');
    await expect(getComputedStyle(muted, '::after').backgroundColor).toBe('rgba(185, 197, 216, 0.25)');
    await expect(getComputedStyle(link).backgroundColor).toBe('rgba(0, 0, 0, 0)');
    await expect(getComputedStyle(button).height).toBe(desktop ? '32px' : '40px');
    await expect(getComputedStyle(byButton(canvasElement, 'Small')).height).toBe(desktop ? '24px' : '32px');
    await expect(getComputedStyle(byButton(canvasElement, 'Large')).height).toBe('40px');
    await expect(getComputedStyle(byButton(canvasElement, 'Extra large')).height).toBe(desktop ? '48px' : '40px');
    await userEvent.hover(button);
    await waitFor(() => expect(getComputedStyle(button).backgroundColor).toBe('rgb(14, 82, 202)'));
    await userEvent.unhover(button);
  },
};

const checkFallback = async (canvas: HTMLElement, dark: boolean) => {
  const primary = byButton(canvas, 'Primary');
  const muted = byButton(canvas, 'Muted');
  const outline = byButton(canvas, 'Outline');
  const link = byButton(canvas, 'Link');
  const ghost = byButton(canvas, 'Ghost');
  const primaryFill = dark ? 'oklch(0.922 0 0)' : 'oklch(0.205 0 0)';
  const accent = dark ? 'oklch(0.269 0 0)' : 'oklch(0.97 0 0)';

  await expect(getComputedStyle(primary).backgroundColor).toBe(paint(primary, primaryFill));
  await expect(getComputedStyle(label(primary)).color).toBe(
    paint(primary, dark ? 'oklch(0.205 0 0)' : 'oklch(0.985 0 0)'),
  );
  await expect(getComputedStyle(primary).height).toBe('36px');
  await expect(getComputedStyle(primary).borderRadius).toBe('8px');
  await expect(getComputedStyle(primary).paddingLeft).toBe('16px');
  await expect(getComputedStyle(label(primary)).fontSize).toBe('14px');
  await expect(getComputedStyle(label(primary)).lineHeight).toBe('20px');
  await expect(getComputedStyle(label(primary)).fontWeight).toBe('500');
  for (const [name, height, padding] of [
    ['Small', '32px', '12px'],
    ['Large', '40px', '24px'],
    ['Extra large', '40px', '24px'],
  ]) {
    const button = byButton(canvas, name);
    await expect(getComputedStyle(button).height).toBe(height);
    await expect(getComputedStyle(button).paddingLeft).toBe(padding);
    await expect(getComputedStyle(label(button)).fontSize).toBe('14px');
  }

  await expect(getComputedStyle(muted, '::after').backgroundColor).toBe(paint(muted, accent));
  await expect(getComputedStyle(outline).backgroundColor).toBe(
    paint(outline, dark ? 'oklch(1 0 0 / 4.5%)' : 'transparent'),
  );
  await expect(getComputedStyle(outline).borderTopColor).toBe(
    paint(outline, dark ? 'oklch(1 0 0 / 15%)' : 'oklch(0.922 0 0)'),
  );
  await expect(getComputedStyle(outline).boxShadow).toBe('rgba(0, 0, 0, 0.05) 0px 1px 2px 0px');
  await expect(getComputedStyle(link).backgroundColor).toBe('rgba(0, 0, 0, 0)');
  await expect(getComputedStyle(ghost).backgroundColor).toBe('rgba(0, 0, 0, 0)');

  const focusBorder = paint(primary, dark ? 'oklch(0.556 0 0)' : 'oklch(0.708 0 0)');
  const focusColor = paint(primary, dark ? 'oklch(0.556 0 0 / 50%)' : 'oklch(0.708 0 0 / 50%)');
  const hoverFill = paint(primary, `color-mix(in oklab, ${primaryFill} 90%, transparent)`);
  const ghostHover = paint(ghost, accent);
  const outlineHover = paint(outline, dark ? 'oklch(1 0 0 / 7.5%)' : accent);
  const secondaryHover = paint(muted, `color-mix(in oklab, ${accent} 80%, transparent)`);
  await waitFor(() => {
    const iconPath = primary.querySelector('[data-slot="icon"] svg path');
    expect(iconPath).not.toBeNull();
    expect(getComputedStyle(iconPath!).fill).toBe(getComputedStyle(label(primary)).color);
  });
  await userEvent.tab();
  await expect(primary).toHaveFocus();
  await waitFor(() => {
    const style = getComputedStyle(primary);
    expect(style.outlineWidth).toBe('3px');
    expect(style.outlineColor).toBe(focusColor);
    expect(style.borderTopColor).toBe(focusBorder);
  });
  for (const button of [muted, outline, link, ghost]) {
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await waitFor(() => {
      if (button === muted) {
        expect(getComputedStyle(button, '::after').boxShadow).toBe(focusBorder + ' 0px 0px 0px 1px inset');
      } else {
        expect(getComputedStyle(button).borderTopColor).toBe(focusBorder);
      }
    });
  }
  await userEvent.hover(primary);
  await waitFor(() => expect(getComputedStyle(primary).backgroundColor).toBe(hoverFill));
  await userEvent.hover(outline);
  await waitFor(() => expect(getComputedStyle(outline).backgroundColor).toBe(outlineHover));
  await userEvent.hover(muted);
  await waitFor(() => {
    const hoverLayer = muted.firstElementChild!;
    expect(getComputedStyle(hoverLayer).backgroundColor).toBe(secondaryHover);
    expect(getComputedStyle(hoverLayer).opacity).toBe('1');
  });
  await userEvent.hover(ghost);
  await waitFor(() => expect(getComputedStyle(ghost).backgroundColor).toBe(ghostHover));
  await userEvent.hover(link);
  await waitFor(() => expect(getComputedStyle(label(link)).textDecorationLine).toBe('underline'));
  await userEvent.unhover(link);
};

export const ShadcnLight = {
  beforeEach: useLook('default'),
  globals: { theme: 'light' },
  render: () => <Matrix fallback />,
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => checkFallback(canvasElement, false),
};
export const ShadcnDark = {
  beforeEach: useLook('default'),
  globals: { theme: 'dark' },
  render: () => <Matrix fallback />,
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => checkFallback(canvasElement, true),
};

export const SmallIconSpacing = {
  beforeEach: useLook('default'),
  render: () => <Matrix fallback />,
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    await expect(contentGap(byButton(canvasElement, 'Small'))).toBe('8px');
  },
};

export const ShadcnWithReseller = {
  beforeEach: useLook('default'),
  globals: { theme: 'light' },
  render: () => (
    <div
      style={
        {
          '--button-primary-background-color': '#123456',
          '--button-primary-text-color': '#abcdef',
          '--button-primary-hover-background-color': '#476583',
          '--button-primary-focus-outline-color': '#725318',
          '--buttons-border-radius': '10px',
        } as CSSProperties
      }
    >
      <Button>Reseller primary</Button>
    </div>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const primary = byButton(canvasElement, 'Reseller primary');
    await expect(getComputedStyle(primary).backgroundColor).toBe('rgb(18, 52, 86)');
    await expect(getComputedStyle(label(primary)).color).toBe('rgb(171, 205, 239)');
    await expect(getComputedStyle(primary).borderRadius).toBe('10px');
    await userEvent.tab();
    await expect(primary).toHaveFocus();
    await waitFor(() => expect(getComputedStyle(primary).borderTopColor).toBe('rgb(114, 83, 24)'));
    await userEvent.hover(primary);
    await waitFor(() => expect(getComputedStyle(primary).backgroundColor).toBe('rgb(71, 101, 131)'));
    await userEvent.unhover(primary);
  },
};

export const HostlessInvertedInk = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div data-inverted-probe="">
      <style>{'[data-inverted-probe] * { transition: none }'}</style>
      <Button inverted>Primary inverted</Button>
      <Button type={ButtonTypes.shimmer} inverted>Shimmer inverted</Button>
      <Button type={ButtonTypes.muted} inverted onDark>Muted inverted on dark</Button>
      <div style={{ '--agent-base': '#123456', '--button-shimmer-inverted-text-color': '#654321',
        '--button-muted-inverted-on-dark-text-color': '#234567' } as CSSProperties}>
        <Button inverted>Hosted primary</Button>
        <Button type={ButtonTypes.shimmer} inverted>Hosted shimmer</Button>
        <Button type={ButtonTypes.muted} inverted onDark>Hosted muted</Button>
      </div>
    </div>
  ),
  play: ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);
    const rest = ['Primary inverted', 'Shimmer inverted', 'Muted inverted on dark'];
    const hosted = ['Hosted primary', 'Hosted shimmer', 'Hosted muted'];
    const read = () => [...rest, ...hosted].map((name) => getComputedStyle(canvas.getByText(name)).color);
    const hostInk = ['rgb(18, 52, 86)', 'rgb(101, 67, 33)', 'rgb(35, 69, 103)'];
    const original = ['rgb(0, 106, 133)', 'rgb(0, 106, 133)', 'rgb(38, 51, 73)', ...hostInk];
    const neutral = ['oklch(0.205 0 0)', 'oklch(0.205 0 0)', 'oklch(0.205 0 0)', ...hostInk];
    expect(readPresetStyles(read)).toEqual({
      designLanguageLight: original, designLanguageDark: original,
      defaultLookLight: neutral, defaultLookDark: neutral,
    });
  },
};

export const HostlessButtonStates = {
  beforeEach: () => {
    const restoreTheme = withoutStorybookTheme();
    const restoreLook = useLook('default')();
    return () => {
      restoreLook();
      restoreTheme();
    };
  },
  render: () => (
    <div data-button-state-probe="">
      <style>{'[data-button-state-probe] * { transition: none !important }'}</style>
      <Button type={ButtonTypes.shimmer} icon={IconNames.add}>Shimmer</Button>
      <Button type={ButtonTypes.default} textColor={ButtonTextColors.ado}>Ado link</Button>
      {[ButtonTypes.default, ButtonTypes.primary, ButtonTypes.secondary, ButtonTypes.shimmer].map((type) => (
        <Button key={type} type={type} icon={IconNames.add} disabled>{`Disabled ${type}`}</Button>
      ))}
      <div style={{
        '--button-shimmer-background-color': '#123456',
        '--button-shimmer-text-color': '#abcdef',
        '--button-shimmer-hover-background-color': '#234567',
        '--button-shimmer-hover-text-color': '#fedcba',
        '--button-shimmer-disabled-text-color': '#345678',
        '--agent-base': '#456789',
      } as CSSProperties}>
        <Button type={ButtonTypes.shimmer} icon={IconNames.add}>Hosted shimmer</Button>
        <Button type={ButtonTypes.shimmer} icon={IconNames.add} disabled>Hosted disabled shimmer</Button>
        <Button type={ButtonTypes.default} textColor={ButtonTextColors.ado}>Hosted Ado link</Button>
      </div>
    </div>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const shimmer = byButton(canvasElement, 'Shimmer');
    const hosted = byButton(canvasElement, 'Hosted shimmer');
    const ado = byButton(canvasElement, 'Ado link');
    const hostedAdo = byButton(canvasElement, 'Hosted Ado link');
    const disabled = [ButtonTypes.default, ButtonTypes.primary, ButtonTypes.secondary, ButtonTypes.shimmer]
      .map((type) => byButton(canvasElement, `Disabled ${type}`));
    const hostedDisabled = byButton(canvasElement, 'Hosted disabled shimmer');
    const iconPath = (button: HTMLElement) => button.querySelector('[data-slot="icon"] svg path');
    await waitFor(() => {
      for (const button of [shimmer, hosted, ...disabled, hostedDisabled]) {
        expect(iconPath(button)).not.toBeNull();
      }
    });
    const readInk = (button: HTMLElement) => getComputedStyle(label(button)).color;
    const readIconInk = (button: HTMLElement) => getComputedStyle(iconPath(button)!).fill;
    const readFace = (button: HTMLElement) => [
      getComputedStyle(button).backgroundColor, readInk(button), readIconInk(button),
    ];
    const read = () => ({
      shimmer: readFace(shimmer),
      ado: readInk(ado),
      disabledInk: disabled.map(readIconInk),
    });
    const looks = readPresetStyles(read);
    expect(looks.defaultLookLight).toEqual({
      shimmer: ['oklch(0.205 0 0)', 'oklch(1 0 0)', 'oklch(1 0 0)'],
      ado: 'oklch(0.205 0 0)',
      disabledInk: ['oklch(0.556 0 0)', 'oklch(0.985 0 0)', 'oklch(0.556 0 0)', 'oklch(0.556 0 0)'],
    });
    expect(looks.defaultLookDark).toEqual({
      shimmer: ['oklch(0.922 0 0)', 'oklch(0.205 0 0)', 'oklch(0.205 0 0)'],
      ado: 'oklch(0.922 0 0)',
      disabledInk: ['oklch(0.708 0 0)', 'oklch(0.205 0 0)', 'oklch(0.708 0 0)', 'oklch(0.708 0 0)'],
    });
    const readHosted = () => [readFace(hosted), readIconInk(hostedDisabled), readInk(hostedAdo)];
    const expectedHosted = [
      ['rgb(18, 52, 86)', 'rgb(171, 205, 239)', 'rgb(171, 205, 239)'], 'rgb(52, 86, 120)', 'rgb(69, 103, 137)',
    ];
    expect(readPresetStyles(readHosted)).toEqual({
      designLanguageLight: expectedHosted, designLanguageDark: expectedHosted,
      defaultLookLight: expectedHosted, defaultLookDark: expectedHosted,
    });
    await userEvent.hover(hosted);
    const expectedHover = ['rgb(35, 69, 103)', 'rgb(254, 220, 186)', 'rgb(254, 220, 186)'];
    await waitFor(() => {
      const { defaultLookLight, defaultLookDark } = readPresetStyles(() => readFace(hosted));
      expect(defaultLookLight).toEqual(expectedHover);
      expect(defaultLookDark).toEqual(expectedHover);
    });
    await userEvent.unhover(hosted);
  },
};

export const HostlessDisabledLabelsAndPaint = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div>
      {[ButtonTypes.default, ButtonTypes.primary, ButtonTypes.secondary].map((type) => (
        <Button key={type} type={type} disabled>{`Disabled ${type}`}</Button>
      ))}
      <div style={{
        '--button-primary-disabled-text-color': '#123456',
        '--button-primary-disabled-background-color': '#143355',
        '--button-primary-disabled-border-color': '#345678',
      } as CSSProperties}>
        <Button type={ButtonTypes.primary} disabled>Hosted disabled primary label</Button>
      </div>
    </div>
  ),
  play: ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const buttons = [ButtonTypes.default, ButtonTypes.primary, ButtonTypes.secondary]
      .map((type) => byButton(canvasElement, `Disabled ${type}`));
    const hosted = byButton(canvasElement, 'Hosted disabled primary label');
    for (const button of [...buttons, hosted]) button.style.transition = 'none';
    const result = readPresetStyles(() => ({
      labels: buttons.map((button) => getComputedStyle(label(button)).color),
      fills: buttons.map((button) => getComputedStyle(button).backgroundColor),
      borders: buttons.slice(1).map((button) => getComputedStyle(button).borderTopWidth),
      primaryOpacity: getComputedStyle(buttons[1]).opacity,
      primaryPointerEvents: getComputedStyle(buttons[1]).pointerEvents,
      primaryCursor: getComputedStyle(buttons[1]).cursor,
      halfInk: paint(buttons[0], 'color-mix(in srgb, var(--vgk-role-fg-muted) 50%, transparent)'),
      halfFill: paint(buttons[0], 'color-mix(in srgb, var(--vgk-role-tint) 50%, transparent)'),
      hosted: [
        getComputedStyle(label(hosted)).color,
        getComputedStyle(hosted).backgroundColor,
        getComputedStyle(hosted).borderTopColor,
      ],
    }));
    for (const scheme of ['defaultLookLight', 'defaultLookDark'] as const) {
      const current = result[scheme];
      const dark = scheme === 'defaultLookDark';
      expect.soft({
        fill: current.fills[1],
        ink: current.labels[1],
        opacity: current.primaryOpacity,
        pointerEvents: current.primaryPointerEvents,
        cursor: current.primaryCursor,
      }).toEqual({
        fill: dark ? 'oklch(0.922 0 0)' : 'oklch(0.205 0 0)',
        ink: dark ? 'oklch(0.205 0 0)' : 'oklch(0.985 0 0)',
        opacity: '0.5',
        pointerEvents: 'auto',
        cursor: 'not-allowed',
      });
      expect.soft([current.labels[0], current.labels[2]]).toEqual([current.halfInk, current.halfInk]);
      expect.soft([current.fills[0], current.fills[2]]).toEqual(['rgba(0, 0, 0, 0)', current.halfFill]);
      expect.soft(current.borders).toEqual(['1px', '1px']);
      expect(current.hosted).toEqual(['rgb(18, 52, 86)', 'rgb(20, 51, 85)', 'rgb(52, 86, 120)']);
    }
  },
};

export const HostlessAdoLinkBorder = {
  beforeEach: withoutStorybookTheme,
  render: () => <Button type={ButtonTypes.default} textColor={ButtonTextColors.ado}>Ado link</Button>,
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const button = byButton(canvasElement, 'Ado link');
    button.style.transition = 'none';
    const border = () => readPresetStyles(() => getComputedStyle(button).borderTopWidth);
    const check = () => {
      const current = border();
      expect(current.defaultLookLight).toBe('1px');
      expect(current.defaultLookDark).toBe('1px');
    };
    check();
    await userEvent.hover(button);
    check();
    await userEvent.unhover(button);
  },
};

export const ClassicStateBaseline = {
  beforeEach: () => {
    const { body } = document;
    const previous = body.getAttribute('data-design-language');
    body.removeAttribute('data-design-language');
    return () => {
      if (previous !== null) body.setAttribute('data-design-language', previous);
    };
  },
  render: () => (
    <div style={{
      '--button-default-background-color': '#234567',
      '--button-default-disabled-text-color': '#567890',
      '--button-default-border-color': '#325467',
      '--button-primary-border-color': '#234567',
      '--button-primary-disabled-text-color': '#123456',
      '--button-primary-disabled-background-color': '#354687',
      '--button-primary-disabled-border-color': '#234567',
      '--button-secondary-disabled-text-color': '#456789',
      '--button-secondary-disabled-background-color': '#56789a',
      '--button-secondary-disabled-border-color': '#6789ab',
      '--button-primary-inverted-background-color': '#cadbee',
      '--button-primary-inverted-text-color': '#345678',
      '--agent-base': '#456789',
    } as CSSProperties}>
      <Button type={ButtonTypes.default} disabled>Disabled default</Button>
      <Button type={ButtonTypes.primary} disabled>Disabled primary</Button>
      <Button type={ButtonTypes.secondary} disabled>Disabled secondary</Button>
      <Button type={ButtonTypes.primary} inverted>Inverted primary</Button>
      <Button type={ButtonTypes.default} textColor={ButtonTextColors.ado}>Ado link</Button>
    </div>
  ),
  play: ({ canvasElement }: { canvasElement: HTMLElement }) => {
    expect(document.body).not.toHaveAttribute('data-design-language');
    const readFace = (name: string) => {
      const button = byButton(canvasElement, name);
      const { backgroundColor, borderTopColor, borderTopWidth } = getComputedStyle(button);
      return [backgroundColor, borderTopColor, borderTopWidth, getComputedStyle(label(button)).color];
    };
    const half = (value: string) =>
      paint(canvasElement, `color-mix(in srgb, ${value} 50%, transparent)`);
    expect(readFace('Disabled default')).toEqual(['rgb(35, 69, 103)', 'rgb(50, 84, 103)', '1px', half('#567890')]);
    expect(readFace('Disabled primary')).toEqual([half('#354687'), 'rgb(35, 69, 103)', '1px', 'rgb(18, 52, 86)']);
    expect(readFace('Disabled secondary')).toEqual([half('#56789a'), 'rgb(103, 137, 171)', '1px', half('#456789')]);
    expect(readFace('Inverted primary')).toEqual(['rgb(202, 219, 238)', 'rgba(0, 0, 0, 0)', '1px', 'rgb(52, 86, 120)']);
    expect(readFace('Ado link')).toEqual(['rgb(35, 69, 103)', 'rgb(50, 84, 103)', '1px', 'rgb(69, 103, 137)']);
  },
};

export const DisabledResellerRgbFallback = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div style={{ backgroundColor: '#fff' }}>
      <div style={{
        '--button-primary-disabled-background-color-rgb': '12, 34, 56',
        '--button-secondary-disabled-background-color-rgb': '12, 34, 56',
      } as CSSProperties}>
        <Button type={ButtonTypes.primary} disabled>Primary RGB only</Button>
        <Button type={ButtonTypes.secondary} disabled>Secondary RGB only</Button>
        <div style={{
          '--button-primary-disabled-background-color': '#abcdef',
          '--button-secondary-disabled-background-color': '#abcdef',
        } as CSSProperties}>
          <Button type={ButtonTypes.primary} disabled>Primary both tokens</Button>
          <Button type={ButtonTypes.secondary} disabled>Secondary both tokens</Button>
        </div>
      </div>
      <div style={{ '--button-primary-disabled-background-color': '#abcdef' } as CSSProperties}>
        <Button type={ButtonTypes.primary} disabled>Primary standalone only</Button>
      </div>
      <Button type={ButtonTypes.primary} disabled>Primary role fallback</Button>
    </div>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const buttons = [
      'Primary RGB only', 'Secondary RGB only', 'Primary both tokens', 'Secondary both tokens',
      'Primary standalone only', 'Primary role fallback',
    ].map((name) => byButton(canvasElement, name));
    for (const button of buttons) button.style.transition = 'none';
    const result = readPresetStyles(() => ({
      fills: buttons.slice(0, 5).map((button) => getComputedStyle(button).backgroundColor),
      opacities: buttons.map((button) => getComputedStyle(button).opacity),
      secondaryStandalone: paint(buttons[3], 'color-mix(in srgb, #abcdef 50%, transparent)'),
    }));
    for (const scheme of ['defaultLookLight', 'defaultLookDark'] as const) {
      expect(result[scheme].fills).toEqual([
        'rgba(12, 34, 56, 0.5)',
        'rgba(12, 34, 56, 0.5)',
        'rgb(171, 205, 239)',
        result[scheme].secondaryStandalone,
        'rgb(171, 205, 239)',
      ]);
    }

    const { page } = await import('vitest/browser');
    const restoreLook = useLook('default')();
    try {
      for (const [button, expected] of [
        [buttons[0], [133.5, 144.5, 155.5]],
        [buttons[4], [171, 205, 239]],
      ] as const) {
        const screenshot = await page.screenshot({ element: button, save: false });
        const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${screenshot}`)).blob());
        const context = document.createElement('canvas').getContext('2d')!;
        context.drawImage(bitmap, 0, 0);
        const pixel = context.getImageData(8, Math.floor(bitmap.height / 2), 1, 1).data;
        bitmap.close();
        const difference = Math.max(...expected.map((channel, index) => Math.abs(pixel[index] - channel)));
        expect.soft(difference, `Rendered RGB: ${pixel.slice(0, 3).join(', ')}`).toBeLessThanOrEqual(1);
      }
    } finally {
      restoreLook();
    }
    for (const scheme of ['defaultLookLight', 'defaultLookDark'] as const) {
      expect(result[scheme].opacities).toEqual(['1', '1', '1', '1', '1', '0.5']);
    }
  },
};

export const DisabledPrimaryInsideClickableRow = {
  args: { onRowClick: fn() },
  render: ({ onRowClick }: { onRowClick: () => void }) => (
    <div onClick={onRowClick}>
      <Button type={ButtonTypes.primary} disabled>Delete</Button>
    </div>
  ),
  play: async ({ args, canvasElement }: {
    args: { onRowClick: ReturnType<typeof fn> };
    canvasElement: HTMLElement;
  }) => {
    const { page } = await import('vitest/browser');
    const button = byButton(canvasElement, 'Delete');
    expect(button).toBeDisabled();
    for (const look of [null, 'default']) {
      const restoreLook = useLook(look)();
      try {
        args.onRowClick.mockClear();
        // Click the native button's padding with the browser's real hit testing.
        await page.elementLocator(button).click({
          force: true,
          position: { x: 8, y: Math.floor(button.offsetHeight / 2) },
        });
        expect(args.onRowClick, look ?? 'classic').not.toHaveBeenCalled();
      } finally {
        restoreLook();
      }
    }
  },
};
