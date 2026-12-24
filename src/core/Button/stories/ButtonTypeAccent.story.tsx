import { IconNames } from '@vanguard/Icon/IconNames';
import React from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { Button, ButtonProps, ButtonSizes, ButtonTypes } from '../Button';
import styles from '../Button.module.scss';
import { ButtonStory } from './_Button.default';
import { expectForeground, getButtonByTestId, getLabel, Surface, waitForIcons } from './_mutedSurfaces';

const description = `
\`accent\` on \`primary\` and \`shimmer\`: the main action on ADO's dark petrol surface only (design language GST-33),
never on white. A solid agent-accent fill, the accent text colour, and a white focus ring.

- **Hover:** the fill turns \`color-mix(in srgb, <fill> 88%, #fff)\`.
- **Shimmer:** the sweep stays, as a light band of the accent (\`color-mix(in srgb, <fill> 80%, #fff)\`) running over
  the fill. On hover the two swap. Reduced motion stops it, like the regular shimmer.
- **Disabled:** the same colours at 40% opacity, with no sweep.
- **Precedence:** \`accent\` wins over \`inverted\`. Ignored on \`default\`, \`secondary\` and \`muted\`.
- **Dark theme:** unchanged. The button sits on its own dark surface, not on the page.

Theme tokens, each with its fallback:
- \`--button-{primary,shimmer}-accent-background-color\` → \`var(--agent-accent, #ffb800)\`
- \`--button-{primary,shimmer}-accent-hover-background-color\` → 88% fill + 12% white
- \`--button-{primary,shimmer}-accent-text-color\` → \`var(--agent-accent-text, #2b1d00)\`
- \`--button-{primary,shimmer}-accent-focus-outline-color\` → \`#fff\`
- \`--button-shimmer-accent-sweep-color\` → 80% fill + 20% white
`;

const ACCENT = 'rgb(255, 184, 0)';
const ACCENT_TEXT = 'rgb(43, 29, 0)';
const WHITE = 'rgb(255, 255, 255)';

const TYPES = [
  { key: 'primary', type: ButtonTypes.primary },
  { key: 'shimmer', type: ButtonTypes.shimmer },
] as const;

const STATES = [
  { key: 'rest', label: 'Get started', props: {} },
  { key: 'icon', label: 'Ask Ado', props: { icon: IconNames.add } },
  { key: 'rounded', label: 'Rounded', props: { rounded: true, icon: IconNames.arrowRight, iconPosition: 'right' } },
  { key: 'disabled', label: 'Disabled', props: { disabled: true, icon: IconNames.add } },
] as const;

const SIZES = [ButtonSizes.small, ButtonSizes.medium, ButtonSizes.large, ButtonSizes.extraLarge] as const;

const CONTENTS = [
  { key: 'label', props: { children: 'Label' } },
  { key: 'icon', props: { children: 'Label', icon: IconNames.add } },
  { key: 'icon-only', props: { ariaLabel: 'Add', icon: IconNames.add } },
] as const;

const IGNORED = [
  { key: 'default', props: { type: ButtonTypes.default } },
  { key: 'secondary', props: { type: ButtonTypes.secondary } },
  { key: 'muted', props: { type: ButtonTypes.muted } },
] as const;

// Theme overrides on a wrapper: `initial` makes a custom property invalid, so var() takes its fallback
const FALLBACK_VARS = {
  '--button-primary-accent-background-color': 'initial',
  '--button-primary-accent-text-color': 'initial',
  '--agent-accent': 'initial',
  '--agent-accent-text': 'initial',
} as React.CSSProperties;
// Only --agent-accent set: the fill, hover and sweep fallbacks are all built from it
const RETHEME_VARS = {
  '--button-primary-accent-background-color': 'initial',
  '--button-primary-accent-hover-background-color': 'initial',
  '--button-shimmer-accent-background-color': 'initial',
  '--button-shimmer-accent-hover-background-color': 'initial',
  '--button-shimmer-accent-sweep-color': 'initial',
  '--agent-accent': 'rgb(255, 122, 89)',
} as React.CSSProperties;
const OVERRIDE_VARS = {
  '--button-primary-accent-background-color': 'rgb(214, 236, 255)',
  '--button-primary-accent-text-color': 'rgb(0, 51, 102)',
  '--button-primary-accent-focus-outline-color': 'rgb(255, 92, 168)',
} as React.CSSProperties;

// matrix: icon, rounded, disabled per type; parity: icon + icon-only per size, accent and plain, per type
const ICON_COUNT = TYPES.length * 3 + TYPES.length * SIZES.length * 2 * 2;

const tid = (type: string, state: string) => `accent-${type}-${state}`;
const pairTid = (type: string, size: string, content: string, accent: boolean) =>
  `parity-${type}-${size}-${content}-${accent ? 'accent' : 'plain'}`;

// Resolves a colour in the button's own context (handles var() fallbacks and color-mix())
const resolveColor = (el: HTMLElement, value: string) => {
  const probe = document.createElement('span');
  probe.style.color = value;
  el.append(probe);
  const color = getComputedStyle(probe).color;
  probe.remove();
  return color;
};

// The (hover: hover) style rules that match the button once :hover is taken out
const hoverRules = (el: HTMLElement) => {
  const found: CSSStyleRule[] = [];
  const matches = (selector: string) => {
    try {
      return el.matches(selector.replaceAll(':hover', ':is(*)'));
    } catch {
      return false;
    }
  };
  const walk = (rules: CSSRuleList, inHoverMedia: boolean) => {
    for (const rule of Array.from(rules)) {
      if (rule instanceof CSSMediaRule) {
        walk(rule.cssRules, inHoverMedia || rule.conditionText.includes('hover: hover'));
        continue;
      }
      if (rule instanceof CSSStyleRule) {
        // split the selector list on top-level commas only
        const selectors = rule.selectorText.split(/,(?![^(]*\))/);
        if (inHoverMedia && selectors.some((selector) => selector.includes(':hover') && matches(selector))) {
          found.push(rule);
        }
      }
      if ('cssRules' in rule) walk((rule as CSSGroupingRule).cssRules, inHoverMedia);
    }
  };
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      walk(sheet.cssRules, false);
    } catch {
      // cross-origin sheet
    }
  }
  return found;
};

const AccentMatrix = ({ onClick }: Pick<ButtonProps, 'onClick'>) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
    {/* keyboard sentinel for the focus-ring checks */}
    <button
      data-testid={'accent-sentinel'}
      style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }}
      aria-label={'sentinel'}
    />
    {TYPES.map(({ key, type }) => (
      <Surface key={key} surface={'teal'} caption={`${key} + accent, on the Ado teal (recommended tile)`}>
        {STATES.map((state) => (
          <Button onClick={onClick} key={state.key} {...state.props} type={type} accent testId={tid(key, state.key)}>
            {state.label}
          </Button>
        ))}
      </Surface>
    ))}
    {TYPES.map(({ key, type }) => (
      <Surface key={`parity-${key}`} surface={'teal'} caption={`${key}: accent next to the plain type, every size`}>
        {SIZES.flatMap((size) =>
          CONTENTS.flatMap((content) =>
            [true, false].map((accent) => (
              <Button
                key={`${size}-${content.key}-${accent}`}
                {...content.props}
                type={type}
                size={size}
                accent={accent}
                testId={pairTid(key, size, content.key, accent)}
              />
            )),
          ),
        )}
      </Surface>
    ))}
    <Surface surface={'teal'} caption={'Ignored: default, secondary and muted with accent'}>
      {IGNORED.map(({ key, props }) => (
        <Button key={key} {...props} accent testId={tid('ignored', key)}>
          {key}
        </Button>
      ))}
    </Surface>
    <Surface surface={'teal'} caption={'inverted + accent: accent wins'}>
      {TYPES.map(({ key, type }) => (
        <Button key={key} type={type} inverted accent testId={tid('precedence', key)}>
          {key}
        </Button>
      ))}
    </Surface>
    <Surface surface={'teal'} caption={'No theme tokens: the literal fallbacks'} style={FALLBACK_VARS}>
      <Button accent testId={tid('fallback', 'primary')}>
        Fallback
      </Button>
    </Surface>
    <Surface surface={'teal'} caption={'A theme with only --agent-accent'} style={RETHEME_VARS}>
      <Button accent testId={tid('retheme', 'primary')}>
        Re-theme
      </Button>
      <Button type={ButtonTypes.shimmer} accent testId={tid('retheme', 'shimmer')}>
        Re-theme
      </Button>
    </Surface>
    <Surface surface={'teal'} caption={'Button tokens set by the theme'} style={OVERRIDE_VARS}>
      <Button accent testId={tid('override', 'primary')}>
        Override
      </Button>
    </Surface>
  </div>
);

const playAccent: ButtonStory['play'] = async ({ canvasElement, args }) => {
  const canvas = within(canvasElement);
  await waitForIcons(canvasElement, ICON_COUNT);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  for (const { key } of TYPES) {
    for (const state of STATES) {
      const button = getButtonByTestId(canvasElement, tid(key, state.key));
      const style = getComputedStyle(button);
      await expect(button).toHaveClass(styles.accent);
      await expectForeground(button, ACCENT_TEXT, state.key !== 'rest');
      await expect(style.backgroundColor).toBe(ACCENT);

      if (state.key === 'disabled') {
        await expect(button).toBeDisabled();
        await expect(style.opacity).toBe('0.4');
        await expect(style.backgroundImage).toBe('none');
        await expect(style.animationName).toBe('none');
        continue;
      }

      await expect(style.opacity).toBe('1');
      if (key === 'shimmer') {
        await expect(style.backgroundImage).toContain('linear-gradient');
        if (reducedMotion) {
          await expect(style.animationName).toBe('none');
        } else {
          await expect(style.animationName).toContain('adoShimmer');
        }
      } else {
        await expect(style.backgroundImage).toBe('none');
      }
    }
  }

  // hover: the fill lightens 12% toward white, set by a (hover: hover) rule
  const primaryRest = getButtonByTestId(canvasElement, tid('primary', 'rest'));
  await expect(resolveColor(primaryRest, 'var(--accent-fill-hover)')).toBe(
    resolveColor(primaryRest, 'color-mix(in srgb, rgb(255, 184, 0) 88%, rgb(255, 255, 255))'),
  );
  await expect(
    hoverRules(primaryRest).some(
      (rule) =>
        rule.selectorText.includes(styles.accent) &&
        rule.style.getPropertyValue('background-color') === 'var(--accent-fill-hover)',
    ),
  ).toBe(true);

  // shimmer: the sweep band is the accent lightened 20% toward white
  const shimmerRest = getButtonByTestId(canvasElement, tid('shimmer', 'rest'));
  await expect(resolveColor(shimmerRest, 'var(--accent-sweep-band)')).toBe(
    resolveColor(shimmerRest, 'color-mix(in srgb, rgb(255, 184, 0) 80%, rgb(255, 255, 255))'),
  );

  // clicks still go through
  await userEvent.click(primaryRest);
  await expect(args.onClick).toHaveBeenCalledTimes(1);
  await userEvent.click(getButtonByTestId(canvasElement, tid('primary', 'disabled')));
  await expect(args.onClick).toHaveBeenCalledTimes(1);

  // focus ring via keyboard: 2px, 2px offset, in the given colour; the regular primary focus look is not applied
  const sentinel = canvas.getByTestId('accent-sentinel');
  const expectKeyboardRing = async (target: HTMLElement, ring: string, fill: string) => {
    target.parentElement!.before(sentinel);
    sentinel.focus();
    await userEvent.tab();
    await waitFor(() => expect(target).toHaveFocus());
    await waitFor(() => {
      const style = getComputedStyle(target);
      expect(style.outlineStyle).toBe('solid');
      expect(style.outlineWidth).toBe('2px');
      expect(style.outlineOffset).toBe('2px');
      expect(style.outlineColor).toBe(ring);
      expect(style.backgroundColor).toBe(fill);
      expect(style.boxShadow).toBe('none');
    });
    target.blur();
  };
  for (const { key } of TYPES) {
    await expectKeyboardRing(getButtonByTestId(canvasElement, tid(key, 'rest')), WHITE, ACCENT);
  }

  // same footprint as the plain type at every size, with and without an icon
  for (const { key } of TYPES) {
    for (const size of SIZES) {
      for (const content of CONTENTS) {
        const accent = getButtonByTestId(canvasElement, pairTid(key, size, content.key, true)).getBoundingClientRect();
        const plain = getButtonByTestId(canvasElement, pairTid(key, size, content.key, false)).getBoundingClientRect();
        await expect(Math.abs(accent.width - plain.width), `${key} ${size} ${content.key} width`).toBeLessThan(0.5);
        await expect(Math.abs(accent.height - plain.height), `${key} ${size} ${content.key} height`).toBeLessThan(0.5);
      }
    }
  }

  // ignored on the other types
  for (const { key } of IGNORED) {
    const button = getButtonByTestId(canvasElement, tid('ignored', key));
    await expect(button).not.toHaveClass(styles.accent);
    await expect(getComputedStyle(button).backgroundColor).not.toBe(ACCENT);
  }

  // accent wins over inverted
  for (const { key } of TYPES) {
    const button = getButtonByTestId(canvasElement, tid('precedence', key));
    await expect(button).toHaveClass(styles.accent);
    await expect(button).not.toHaveClass(styles.inverted);
    await expect(getComputedStyle(button).backgroundColor).toBe(ACCENT);
  }

  // no theme tokens: the literal fallbacks
  const fallback = getButtonByTestId(canvasElement, tid('fallback', 'primary'));
  await expect(getComputedStyle(fallback).backgroundColor).toBe(ACCENT);
  await expectForeground(fallback, ACCENT_TEXT);

  // a theme that only sets --agent-accent
  const RETHEME = 'rgb(255, 122, 89)';
  for (const { key } of TYPES) {
    const retheme = getButtonByTestId(canvasElement, tid('retheme', key));
    await expect(getComputedStyle(retheme).backgroundColor).toBe(RETHEME);
    // the hover fallback: 88% of the fill, 12% white
    await expect(resolveColor(retheme, 'var(--accent-fill-hover)')).toBe(
      resolveColor(retheme, `color-mix(in srgb, ${RETHEME} 88%, rgb(255, 255, 255))`),
    );
  }
  // the sweep fallback: 80% of the fill, 20% white
  const rethemeShimmer = getButtonByTestId(canvasElement, tid('retheme', 'shimmer'));
  await expect(resolveColor(rethemeShimmer, 'var(--accent-sweep-band)')).toBe(
    resolveColor(rethemeShimmer, `color-mix(in srgb, ${RETHEME} 80%, rgb(255, 255, 255))`),
  );

  // the button tokens win over the agent tokens
  const override = getButtonByTestId(canvasElement, tid('override', 'primary'));
  await expect(getComputedStyle(override).backgroundColor).toBe('rgb(214, 236, 255)');
  await expect(getComputedStyle(getLabel(override)).color).toBe('rgb(0, 51, 102)');
  await expectKeyboardRing(override, 'rgb(255, 92, 168)', 'rgb(214, 236, 255)');
};

// Accent primary & shimmer, light theme
export const ButtonTypeAccent: ButtonStory = {
  globals: { theme: 'light' },
  parameters: { docs: { description: { story: description } } },
  args: { onClick: fn() },
  render: (args) => <AccentMatrix onClick={args.onClick} />,
  play: playAccent,
};

// The same checks under the dark theme global: the colours don't change
export const ButtonTypeAccentDarkTheme: ButtonStory = {
  globals: { theme: 'dark' },
  parameters: {
    docs: { description: { story: 'Accent primary & shimmer with the dark theme: same colours as light.' } },
  },
  args: { onClick: fn() },
  render: (args) => <AccentMatrix onClick={args.onClick} />,
  play: playAccent,
};
