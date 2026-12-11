import { ConnectionChip } from '@common/ConnectionChip/ConnectionChip';
import { DashboardCard } from '@common/DashboardCard/DashboardCard';
import { AccentPill } from '@common/DesignLanguageAccent/AccentPill/AccentPill';
import { AccentThemeFrames } from '@common/DesignLanguageAccent/AccentThemeFrames/AccentThemeFrames';
import { AdoIconTile } from '@common/DesignLanguageAccent/AdoIconTile/AdoIconTile';
import { EngagementBoxCard } from '@common/EngagementBoxCard/EngagementBoxCard';
import { FormAiAssistantAnswer } from '@common/FormAiAssistant/FormAiAssistantAnswer/FormAiAssistantAnswer';
import { useFormAiAssistant } from '@common/FormAiAssistant/use-form-ai-assistant';
import { HoverableCard } from '@common/HoverableCard/HoverableCard';
import { SplitDialogSegment } from '@common/SplitDialog/SplitDialogSegment/SplitDialogSegment';
import { ToggleChip } from '@common/ToggleChip/ToggleChip';
import { WaitRing } from '@common/WaitRing/WaitRing';
import type { StoryObj } from '@storybook/react';
import { ColorPicker } from '@vanguard/ColorPicker/ColorPicker';
import { Drawer } from '@vanguard/Drawer/Drawer';
import { IconNames } from '@vanguard/Icon/IconNames';
import { StatusBadge } from '@vanguard/StatusBadge/StatusBadge';
import { useState } from 'react';
import { expect, waitFor, within } from 'storybook/test';
import { userEvent } from 'vitest/browser';

type Scheme = 'light' | 'dark';

const activateDesignLanguage = () => {
  const { body } = document;
  const previousLook = body.getAttribute('data-design-language');
  body.setAttribute('data-design-language', '');
  return () => {
    if (previousLook === null) body.removeAttribute('data-design-language');
    else body.setAttribute('data-design-language', previousLook);
  };
};

const controlStates = (scheme: Scheme): StoryObj => ({
  globals: { theme: scheme },
  beforeEach: activateDesignLanguage,
  render: () => (
    <div style={{ backgroundColor: 'var(--fn-bg-surface)', padding: 16 }}>
      <HoverableCard title="Card" onClick={() => undefined} buttonProps={{ children: 'Inspect' }}>
        Card details
      </HoverableCard>
      {/* tintPress is exported for hosts and currently has no internal production reader. */}
      <div data-testid="pressed-role" style={{ backgroundColor: 'var(--dl-tint-press)' }}>Pressed tint</div>
      <button type="button">Before color field</button>
      <ColorPicker testId="ring" label="Accent color" color="#336699" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(document.documentElement.style.colorScheme).toBe(scheme));
    const canvas = within(canvasElement);
    const button = canvas.getByRole('button', { name: 'Inspect' });
    const channels = scheme === 'light' ? '80, 101, 134' : '185, 197, 216';
    await expect(getComputedStyle(button).backgroundColor).toBe('rgba(' + channels + ', 0.08)');
    await userEvent.hover(button);
    await waitFor(() => expect(getComputedStyle(button).backgroundColor).toBe('rgba(' + channels + ', 0.14)'));
    await expect(getComputedStyle(canvas.getByTestId('pressed-role')).backgroundColor).toBe('rgba(' + channels + ', 0.2)');

    canvas.getByRole('button', { name: 'Before color field' }).focus();
    await userEvent.keyboard('{Tab}');
    const swatch = canvas.getByTestId('ring-color');
    await expect(swatch).toHaveFocus();
    const gap = scheme === 'light' ? 'rgb(255, 255, 255)' : 'rgb(246, 249, 252)';
    await expect(getComputedStyle(swatch).boxShadow).toContain(gap + ' 0px 0px 0px 2px');

    const { style } = document.body;
    const accentProperties = ['--p500', '--p500-rgb'];
    const previous = accentProperties.map((name) => [name, style.getPropertyValue(name), style.getPropertyPriority(name)] as const);
    style.setProperty('--p500', '#005577');
    try {
      await expect(getComputedStyle(swatch).boxShadow).toContain('rgb(0, 85, 119) 0px 0px 0px 4px');
      await expect(computedPaint('color', 'rgb(var(--dl-accent-rgb))')).toBe('rgb(0, 98, 255)');
      style.setProperty('--p500-rgb', 'initial');
      const halo = (base: string) => computedPaint('boxShadow', `0 0 0 7px color-mix(in srgb, ${base} 18%, transparent)`);
      await expect(getComputedStyle(swatch).boxShadow).toContain(halo('#005577'));
      style.setProperty('--p500-rgb', '220, 10, 20');
      await expect(getComputedStyle(swatch).boxShadow).toContain(halo('#dc0a14'));
    } finally {
      for (const [name, value, priority] of previous) {
        if (value) style.setProperty(name, value, priority);
        else style.removeProperty(name);
      }
    }
  },
});

export const ControlsLight = controlStates('light');
export const ControlsDark = controlStates('dark');

const OverlayConsumers = () => {
  const [open, setOpen] = useState(false);

  return (
    <div style={{ backgroundColor: 'var(--fn-bg-surface)', padding: 16 }}>
      <ToggleChip pressed onToggle={() => undefined}>Selected chip</ToggleChip>
      <WaitRing />
      {/* The shared loader veil and skeleton highlight have no internal consumers yet. */}
      <div data-testid="loader-veil" style={{ backgroundColor: 'var(--dl-loader-veil)' }}>Loader veil</div>
      <div data-testid="skeleton-highlight" style={{ backgroundColor: 'var(--dl-skeleton-highlight)' }}>Skeleton highlight</div>
      <button type="button" onClick={() => setOpen(true)}>Open drawer</button>
      <Drawer open={open} variant="temporary" onClose={() => setOpen(false)}>
        Drawer content
      </Drawer>
    </div>
  );
};

const computedPaint = (property: 'backgroundColor' | 'boxShadow' | 'color', value: string) => {
  const probe = document.createElement('span');
  probe.style[property] = value;
  document.body.appendChild(probe);
  const paint = getComputedStyle(probe)[property];
  probe.remove();
  return paint;
};

const overlayStates = (scheme: Scheme): StoryObj => ({
  globals: { theme: scheme },
  beforeEach: activateDesignLanguage,
  render: () => <OverlayConsumers />,
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(document.documentElement.style.colorScheme).toBe(scheme));
    const canvas = within(canvasElement);
    const isDark = scheme === 'dark';
    const themeProperties = ['--p100', '--p200', '--p700', '--fn-divider-gl', '--fn-shadow', '--fn-shadow-rgb'];
    const { style } = document.body;
    const previous = themeProperties.map((name) => [name, style.getPropertyValue(name), style.getPropertyPriority(name)] as const);
    // Exercise the palette a consumer gets when the host does not supply these keys.
    for (const name of themeProperties) style.setProperty(name, 'initial');

    try {
      const chip = canvas.getByRole('button', { name: 'Selected chip' });
      await waitFor(() => expect(getComputedStyle(chip).backgroundColor).toBe(isDark ? 'rgb(38, 51, 73)' : 'rgb(221, 240, 245)'));
      await expect(getComputedStyle(chip).color).toBe(isDark ? 'rgb(109, 179, 255)' : 'rgb(0, 73, 93)');
      await userEvent.hover(chip);
      await waitFor(() => expect(getComputedStyle(chip).backgroundColor).toBe(isDark ? 'rgb(0, 54, 158)' : 'rgb(200, 230, 238)'));

      const disc = canvas.getByRole('status').querySelector<HTMLElement>('[aria-hidden="true"]')!;
      const ring = disc.firstElementChild!;
      await expect(getComputedStyle(ring).borderRightColor).toBe(isDark ? 'rgb(38, 51, 73)' : 'rgb(230, 234, 240)');
      const shadow = (base: string) => computedPaint(
        'boxShadow',
        `0 12px 40px color-mix(in srgb, ${base} 16%, transparent), 0 2px 6px color-mix(in srgb, ${base} 7%, transparent)`,
      );
      await expect(getComputedStyle(disc).boxShadow).toBe(shadow(isDark ? '#ffffff' : '#01040b'));
      style.setProperty('--fn-shadow', '#123456');
      await expect(getComputedStyle(disc).boxShadow).toBe(shadow('#123456'));
      style.setProperty('--fn-shadow-rgb', '220, 10, 20');
      await expect(getComputedStyle(disc).boxShadow).toBe(shadow('#dc0a14'));

      const loaderBase = isDark ? '#18212f' : 'white';
      await expect(getComputedStyle(canvas.getByTestId('loader-veil')).backgroundColor).toBe(
        computedPaint('backgroundColor', `color-mix(in srgb, ${loaderBase} 45%, transparent)`),
      );
      await expect(getComputedStyle(canvas.getByTestId('skeleton-highlight')).backgroundColor).toBe(
        isDark ? 'rgb(185, 197, 216)' : 'rgb(255, 255, 255)',
      );

      await userEvent.click(canvas.getByRole('button', { name: 'Open drawer' }));
      const backdrop = document.querySelector<HTMLElement>('.MuiBackdrop-root')!;
      const modalBase = isDark ? '#090d17' : '#263349';
      await expect(getComputedStyle(backdrop).backgroundColor).toBe(
        computedPaint('backgroundColor', `color-mix(in srgb, ${modalBase} 38%, transparent)`),
      );
      await userEvent.keyboard('{Escape}');
    } finally {
      for (const [name, value, priority] of previous) {
        if (value) style.setProperty(name, value, priority);
        else style.removeProperty(name);
      }
    }
  },
});

export const OverlaysLight = overlayStates('light');
export const OverlaysDark = overlayStates('dark');

// These shared fallbacks are exercised directly until their component readers land.
const surfaceStates = (scheme: Scheme): StoryObj => ({
  globals: { theme: scheme },
  beforeEach: activateDesignLanguage,
  render: () => (
    <section data-testid="shared-surface" style={{ backgroundColor: 'var(--dl-surface)', color: 'var(--dl-fg)' }}>
      Surface
      <div
        data-testid="variant-surface"
        style={{ backgroundColor: 'var(--dl-surface-variant)', color: 'var(--dl-fg-muted)' }}
      >
        Variant surface
      </div>
      <span data-testid="danger-hover-base" style={{ backgroundColor: 'var(--dl-danger-action-hover-base)' }}>
        Danger hover mix base
      </span>
    </section>
  ),
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(document.documentElement.style.colorScheme).toBe(scheme));
    const canvas = within(canvasElement);
    const isDark = scheme === 'dark';
    const surface = getComputedStyle(canvas.getByTestId('shared-surface'));
    const variant = getComputedStyle(canvas.getByTestId('variant-surface'));
    const danger = getComputedStyle(canvas.getByTestId('danger-hover-base'));
    await expect(surface.backgroundColor).toBe(computedPaint('backgroundColor', isDark ? '#18212f' : '#ffffff'));
    await expect(surface.color).toBe(computedPaint('color', isDark ? '#f6f9fc' : '#263349'));
    await expect(variant.backgroundColor).toBe(computedPaint('backgroundColor', isDark ? '#01040b' : '#f2f5f9'));
    await expect(variant.color).toBe(computedPaint('color', isDark ? '#b9c5d8' : '#506586'));
    await expect(danger.backgroundColor).toBe(computedPaint('backgroundColor', isDark ? '#ffece6' : '#5c0a05'));
  },
});

export const SurfacesLight = surfaceStates('light');
export const SurfacesDark = surfaceStates('dark');

const badgeColors = [
  {
    status: 'warning',
    label: 'Warning',
    host: { fill: '--w100', ink: '--w900', base: '--w500', rgb: '--w500-rgb' },
    opacity: 14,
    light: { ink: '#9a5806', base: '#db7d0a' },
    dark: { ink: '#ef8700', base: '#ef8700' },
  },
  {
    status: 'success',
    label: 'Success',
    host: { fill: '--s100', ink: '--s900', base: '--s500', rgb: '--s500-rgb' },
    opacity: 12,
    light: { ink: '#137a2a', base: '#1ba138' },
    dark: { ink: '#36c34f', base: '#36c34f' },
  },
  {
    status: 'limitExcedeed',
    label: 'Error',
    host: { fill: '--e100', ink: '--e900', base: '--e500', rgb: '--e500-rgb' },
    opacity: 12,
    light: { ink: '#c0271c', base: '#f44034' },
    dark: { ink: '#fe6b5e', base: '#ff5242' },
  },
] as const;

const statusStates = (scheme: Scheme): StoryObj => ({
  globals: { theme: scheme },
  beforeEach: activateDesignLanguage,
  render: () => (
    <div style={{ backgroundColor: 'var(--fn-bg-surface)', padding: 16 }}>
      {badgeColors.map(({ status, label }) => <StatusBadge key={status} status={status} text={label} translate={false} />)}
    </div>
  ),
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(document.documentElement.style.colorScheme).toBe(scheme));
    const canvas = within(canvasElement);
    const { style } = document.body;

    for (const { label, host, opacity, [scheme]: palette } of badgeColors) {
      // Remove the badge's stronger theme keys so its foreground and background read the shared status roles.
      const properties = Object.values(host);
      const previous = properties.map((name) => [name, style.getPropertyValue(name), style.getPropertyPriority(name)] as const);
      for (const name of properties) style.setProperty(name, 'initial');

      try {
        const labelElement = canvas.getByText(label);
        const badge = labelElement.closest('[data-slot="status-badge"]')!;
        await expect(getComputedStyle(labelElement).color).toBe(computedPaint('color', palette.ink));
        const fill = (base: string) => computedPaint(
          'backgroundColor',
          `color-mix(in srgb, ${base} ${opacity}%, transparent)`,
        );
        await expect(getComputedStyle(badge).backgroundColor).toBe(fill(palette.base));
        style.setProperty(host.base, '#21778b');
        await expect(getComputedStyle(badge).backgroundColor).toBe(fill('#21778b'));
        style.setProperty(host.rgb, '220, 10, 20');
        await expect(getComputedStyle(badge).backgroundColor).toBe(fill('#dc0a14'));
      } finally {
        for (const [name, value, priority] of previous) {
          if (value) style.setProperty(name, value, priority);
          else style.removeProperty(name);
        }
      }
    }
  },
});

export const StatusLight = statusStates('light');
export const StatusDark = statusStates('dark');

const scoreColors = [
  {
    level: 'bad',
    dotColor: 'var(--dl-score-bad)',
    labelColor: 'var(--dl-score-bad-fg)',
    light: { dot: '#f44034', ink: '#c0271c' },
    dark: { dot: '#ff5242', ink: '#fe6b5e' },
  },
  {
    level: 'unstable',
    dotColor: 'var(--dl-score-unstable)',
    labelColor: 'var(--dl-score-unstable-fg)',
    light: { dot: '#e14d12', ink: '#a8380b' },
    dark: { dot: '#f76d21', ink: '#f76d21' },
  },
  {
    level: 'stable',
    dotColor: 'var(--dl-score-stable)',
    labelColor: 'var(--dl-score-stable-fg)',
    light: { dot: '#db7d0a', ink: '#9a5806' },
    dark: { dot: '#ffcf5e', ink: '#ffcf5e' },
  },
  {
    level: 'good',
    dotColor: 'var(--dl-score-good)',
    labelColor: 'var(--dl-score-good-fg)',
    light: { dot: '#259a87', ink: '#17695c' },
    dark: { dot: '#6accb8', ink: '#6accb8' },
  },
  {
    level: 'excellent',
    dotColor: 'var(--dl-score-excellent)',
    labelColor: 'var(--dl-score-excellent-fg)',
    light: { dot: '#1ba138', ink: '#137a2a' },
    dark: { dot: '#36c34f', ink: '#36c34f' },
  },
] as const;

// Mirrors the host's score pill role reads, with the dark-aware ground it needs before the dark preset is enabled.
const scoreStates = (scheme: Scheme): StoryObj => ({
  globals: { theme: scheme },
  beforeEach: activateDesignLanguage,
  render: () => (
    <ul>
      {scoreColors.map(({ level, dotColor, labelColor }) => (
        <li key={level} style={{ backgroundColor: 'var(--fn-bg-surface)' }}>
          <span
            data-testid={`score-dot-${level}`}
            aria-hidden="true"
            style={{
              display: 'inline-block',
              width: 8,
              height: 8,
              marginInlineEnd: 8,
              borderRadius: '50%',
              backgroundColor: dotColor,
            }}
          />
          <span style={{ color: labelColor }}>{level}</span>
        </li>
      ))}
    </ul>
  ),
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(document.documentElement.style.colorScheme).toBe(scheme));
    const canvas = within(canvasElement);

    for (const { level, [scheme]: { dot, ink } } of scoreColors) {
      await expect(getComputedStyle(canvas.getByTestId(`score-dot-${level}`)).backgroundColor).toBe(
        computedPaint('backgroundColor', dot),
      );
      await expect(getComputedStyle(canvas.getByText(level)).color).toBe(computedPaint('color', ink));
    }
  },
});

export const ScoresLight = scoreStates('light');
export const ScoresDark = scoreStates('dark');

const shellStates = (scheme: Scheme): StoryObj => ({
  globals: { theme: scheme },
  beforeEach: activateDesignLanguage,
  render: () => (
    <AccentThemeFrames width="390px">
      <span data-testid="shell-text" style={{ color: 'var(--dl-shell-fg)' }}>Shell text</span>
      <span data-testid="shell-muted" style={{ color: 'var(--dl-shell-muted)' }}>Muted shell text</span>
      <ConnectionChip testId="accent-chip" tone="accent" text="Primary account" translate={false} />
      <StatusBadge status="neutral" text="Idle" translate={false} />
    </AccentThemeFrames>
  ),
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(document.documentElement.style.colorScheme).toBe(scheme));
    const canvas = within(canvasElement);
    const frame = canvas.getByTestId('accent-theme-rc');
    const page = frame.parentElement!;
    const sample = within(frame);
    const isDark = scheme === 'dark';
    const { style } = document.body;
    const properties = [
      '--shell-fg', '--shell-muted', '--fn-fg-light', '--fn-fg-lightest', '--p700', '--cloud-base',
      '--n500', '--n500-rgb', '--fn-bg',
    ];
    const previous = properties.map((name) => [name, style.getPropertyValue(name), style.getPropertyPriority(name)] as const);
    for (const name of properties) style.setProperty(name, 'initial');

    try {
      const color = (value: string) => computedPaint('color', value);
      const shellText = sample.getByTestId('shell-text');
      const muted = sample.getByTestId('shell-muted');
      const chip = sample.getByTestId('accent-chip');
      const badge = sample.getByText('Idle').closest('[data-slot="status-badge"]')!;
      await expect(getComputedStyle(shellText).color).toBe(color(isDark ? '#b9c5d8' : '#506586'));
      await expect(getComputedStyle(muted).color).toBe(color(isDark ? '#b9c5d8' : '#869cc0'));
      await expect(getComputedStyle(chip).color).toBe(color(isDark ? '#6db3ff' : '#00495d'));
      await expect(getComputedStyle(page).backgroundColor).toBe(
        computedPaint('backgroundColor', isDark ? '#090d17' : '#f5fcff'),
      );
      const neutralFill = (base: string) => computedPaint(
        'backgroundColor',
        `color-mix(in srgb, ${base} 10%, transparent)`,
      );
      await expect(getComputedStyle(badge).backgroundColor).toBe(neutralFill(isDark ? '#b9c5d8' : '#506586'));

      style.setProperty('--shell-fg', '#123456');
      style.setProperty('--fn-fg-lightest', '#556677');
      style.setProperty('--p700', '#445566');
      style.setProperty('--n500', '#667788');
      await expect(getComputedStyle(shellText).color).toBe(color('#123456'));
      await expect(getComputedStyle(muted).color).toBe(color('#556677'));
      await expect(getComputedStyle(chip).color).toBe(color('#445566'));
      await expect(getComputedStyle(badge).backgroundColor).toBe(neutralFill('#667788'));
      style.setProperty('--n500-rgb', '220, 10, 20');
      await expect(getComputedStyle(badge).backgroundColor).toBe(neutralFill('#dc0a14'));
    } finally {
      for (const [name, value, priority] of previous) {
        if (value) style.setProperty(name, value, priority);
        else style.removeProperty(name);
      }
    }
  },
});

export const ShellLight = shellStates('light');
export const ShellDark = shellStates('dark');

const HighlightAndShadowConsumers = () => {
  const assistant = useFormAiAssistant({
    value: '',
    setValue: () => undefined,
    generateCallback: async () => 'Answer',
    adjustCallback: async (value) => value,
  });

  return (
    <div style={{ maxWidth: 480 }}>
      <EngagementBoxCard
        name="Engagement"
        total={1}
        iconName={IconNames.check}
        description="A card with a list"
        linkText="Open list"
        onLinkClick={() => undefined}
        testId="hover-shadow"
      />
      <DashboardCard title="Shared highlight">
        <AccentPill kind="recommended" testId="highlight-pill" />
        <AdoIconTile testId="highlight-tile" />
        <SplitDialogSegment
          options={[{ value: 'primary', label: 'Primary' }]}
          value="primary"
          ariaLabel="Preview segment"
          testIdPrefix="shadow-segment"
          onChange={() => undefined}
        />
        <FormAiAssistantAnswer assistant={assistant} testIdPrefix="shadow-field" />
      </DashboardCard>
    </div>
  );
};

const highlightAndShadowStates = (scheme: Scheme): StoryObj => ({
  globals: { theme: scheme },
  beforeEach: activateDesignLanguage,
  render: () => <HighlightAndShadowConsumers />,
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(document.documentElement.style.colorScheme).toBe(scheme));
    const canvas = within(canvasElement);
    const isDark = scheme === 'dark';
    const { style } = document.body;
    const overrides = {
      '--ado-highlight': '#11c7e6',
      '--ado-highlight-on': '#00272f',
      '--ado-highlight-soft': '#e1f8fe',
      '--ado-highlight-strong': '#047689',
      '--fn-shadow': '#123456',
    };
    const properties = [...Object.keys(overrides), '--fn-shadow-rgb'];
    const previous = properties.map((name) => [name, style.getPropertyValue(name), style.getPropertyPriority(name)] as const);
    for (const name of properties) style.setProperty(name, 'initial');

    try {
      const pill = canvas.getByTestId('highlight-pill');
      const tile = canvas.getByTestId('highlight-tile');
      const expectHighlight = async (fill: string, onFill: string, soft: string, strong: string) => {
        await expect(getComputedStyle(pill).backgroundColor).toBe(computedPaint('backgroundColor', fill));
        await expect(getComputedStyle(pill).color).toBe(computedPaint('color', onFill));
        await expect(getComputedStyle(tile).backgroundColor).toBe(computedPaint('backgroundColor', soft));
        await expect(getComputedStyle(tile).color).toBe(computedPaint('color', strong));
      };
      await expectHighlight(...(isDark
        ? ['#ffcf5e', '#090d17', '#464438', '#ffe7ab'] as const
        : ['#ffb800', '#2b1d00', '#fff1cc', '#8c6500'] as const));

      const card = canvas.getByText('Shared highlight').closest('[data-slot="dashboard-card"]')!;
      const field = canvas.getByTestId('shadow-field-answer').closest('[data-slot="form-ai-assistant-answer"]')!;
      const segment = canvas.getByRole('group', { name: 'Preview segment' });
      const hoverCard = canvas.getByTestId('hover-shadow');
      const shadowPaint = (base: string, stops: ReadonlyArray<readonly [string, number]>) => computedPaint(
        'boxShadow',
        stops.map(([geometry, opacity]) => `${geometry} color-mix(in srgb, ${base} ${opacity}%, transparent)`).join(', '),
      );
      const base = isDark ? '#ffffff' : '#01040b';
      await expect(getComputedStyle(card).boxShadow).toBe(shadowPaint(base, [['0 4px 12px', 5]]));
      await expect(getComputedStyle(field).boxShadow).toBe(shadowPaint(base, [['0 1px 2px', 4], ['0 3px 10px', 4.5]]));
      await expect(getComputedStyle(segment).boxShadow).toBe(shadowPaint(base, [['0 1px 2px', 5], ['0 4px 14px', 6]]));
      await userEvent.hover(hoverCard);
      const hoverStops = [['0 2px 4px', 6], ['0 10px 24px', 9]] as const;
      const hoverShadow = shadowPaint(base, hoverStops);
      await waitFor(() => expect(getComputedStyle(hoverCard).boxShadow).toBe(hoverShadow));

      for (const [name, value] of Object.entries(overrides)) style.setProperty(name, value);
      await expectHighlight('#11c7e6', '#00272f', '#e1f8fe', '#047689');
      const themedShadow = shadowPaint('#123456', hoverStops);
      await waitFor(() => expect(getComputedStyle(hoverCard).boxShadow).toBe(themedShadow));
      style.setProperty('--fn-shadow-rgb', '220, 10, 20');
      const resellerHover = shadowPaint('#dc0a14', hoverStops);
      await waitFor(() => expect(getComputedStyle(hoverCard).boxShadow).toBe(resellerHover));
      await expect(getComputedStyle(card).boxShadow).toBe(shadowPaint('#dc0a14', [['0 4px 12px', 5]]));
      await expect(getComputedStyle(segment).boxShadow).toBe(shadowPaint('#dc0a14', [['0 1px 2px', 5], ['0 4px 14px', 6]]));
      await expect(getComputedStyle(field).boxShadow).toBe(shadowPaint('#dc0a14', [['0 1px 2px', 4], ['0 3px 10px', 4.5]]));
    } finally {
      for (const [name, value, priority] of previous) {
        if (value) style.setProperty(name, value, priority);
        else style.removeProperty(name);
      }
    }
  },
});

export const HighlightsAndShadowsLight = highlightAndShadowStates('light');
export const HighlightsAndShadowsDark = highlightAndShadowStates('dark');

export default { title: 'Vanguard/Configuration/Shared palette' };
