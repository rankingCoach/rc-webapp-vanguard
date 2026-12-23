import '@testing-library/jest-dom/vitest';

import styles from '@vanguard/Button/Button.module.scss';
import { act, render } from '@test-utils/test-utils';
import { Button, ButtonSizes } from '@vanguard/Button/Button';
import { IconNames } from '@vanguard/Icon/IconNames';
import { VanguardThemeProvider } from '@vanguard/VanguardThemeProvider/VanguardThemeProvider';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, test } from 'vitest';
import { useThemeDefaultProps } from '../core/_internal/theme-default-props';
import { useHasDesignLanguageAttribute } from '../helpers/is-design-language';
import { VANGUARD_PRESET_SWITCH, VANGUARD_PRESETS, type VanguardBehaviourKnobs } from './knobs.generated';
import registry from './knobs.registry.json';
import { defineVanguardConfig, resolveVanguardConfig, type VanguardProjectConfig } from './vanguard-config';
import {
  readPresetSwitch,
  subscribePresetSwitch,
  useComponentDefaults,
  useVanguardBehaviour,
  useVanguardPreset,
  VANGUARD_PRESET_ATTRIBUTE,
  type VanguardPresetSwitch,
  writePresetSwitch,
} from './vanguard-config-context';

/**
 * .vanguard config engine (5.0, G3-CONFIG-ENGINE): resolution, the default-prop and behaviour hooks, the preset
 * attribute, and the Button proof (no config = unchanged output; knobs apply; instance props win).
 */
afterEach(() => document.body.removeAttribute(VANGUARD_PRESET_ATTRIBUTE));

const seen: unknown[] = [];
afterEach(() => {
  seen.length = 0;
});
const DefaultsProbe = ({ props, name = 'Button' }: { props: Record<string, unknown>; name?: string }) => {
  seen.push(useComponentDefaults(name, props));
  return null;
};
const LegacyProbe = () => {
  seen.push(useThemeDefaultProps({ size: undefined } as Record<string, unknown>, 'MuiButton'));
  return null;
};
const PresetProbe = () => {
  seen.push(useVanguardPreset());
  return null;
};
const FlagProbe = () => {
  seen.push(useHasDesignLanguageAttribute());
  return null;
};
const BehaviourProbe = () => {
  seen.push(useVanguardBehaviour('button.hoverIconGrow'));
  return null;
};

describe('resolveVanguardConfig', () => {
  test('no config: classic (the design-language switch absent = classic) with its full behaviour map', () => {
    const r = resolveVanguardConfig();
    expect(r.preset).toBe('classic');
    expect(r.behaviour).toEqual(VANGUARD_PRESETS.classic.behaviour);
    expect(r.components).toEqual({});
  });

  test('preset classic, then single knobs override it', () => {
    const r = resolveVanguardConfig({
      preset: 'classic',
      behaviour: { 'button.hoverIconGrow': false },
      components: { Button: { size: ButtonSizes.small } },
    });
    expect(r.preset).toBe('classic');
    expect(r.behaviour['button.hoverIconGrow']).toBe(false);
    expect(r.components.Button).toEqual({ size: 'small' });
    expect(r.components.PageSectionRecommended).toBeUndefined();
  });

  test('defineVanguardConfig is a typed identity', () => {
    const c: VanguardProjectConfig = { preset: 'classic' };
    expect(defineVanguardConfig(c)).toBe(c);
  });

  test('the TS presets expose the expected component overrides and behaviour defaults', () => {
    expect(VANGUARD_PRESETS.designLanguage.components).toEqual({});
    expect(VANGUARD_PRESETS.default.components).toEqual({ Textarea: { minRows: 1 } });
    expect(VANGUARD_PRESETS.classic.components).toEqual({});
    const behaviourKnobs = registry.knobs.filter((k) => k.kind === 'behaviour');
    expect(VANGUARD_PRESETS.classic.behaviour).toEqual(
      Object.fromEntries(behaviourKnobs.map((k) => [k.id, k.classic])),
    );
    expect(VANGUARD_PRESETS.designLanguage.behaviour).toEqual(
      Object.fromEntries(behaviourKnobs.map((k) => [k.id, k.designLanguage])),
    );
    expect(VANGUARD_PRESETS.default.behaviour).toEqual(
      Object.fromEntries(behaviourKnobs.map((k) => [k.id, 'default' in k ? k.default : k.designLanguage])),
    );
    expect(VANGUARD_PRESETS.classic.behaviour['flatPage.backLink']).toBe(true);
    expect(VANGUARD_PRESETS.designLanguage.behaviour['flatPage.backLink']).toBe(true);
    expect(VANGUARD_PRESETS.classic.behaviour['infoBox.toneGlyphOnly']).toBe(false);
    expect(VANGUARD_PRESETS.default.behaviour['infoBox.toneGlyphOnly']).toBe(true);
  });
});

describe('useComponentDefaults', () => {
  test('without a provider config the same props object comes back (zero cost)', () => {
    const props = { size: undefined, children: 'x' };
    render(<DefaultsProbe props={props} />);
    render(
      <VanguardThemeProvider>
        <DefaultsProbe props={props} />
      </VanguardThemeProvider>,
    );
    expect(seen).toEqual([props, props]);
    expect(seen.every((p) => p === props)).toBe(true);
  });

  test('a config without an entry for the component also returns the same object', () => {
    const props = { label: 'L' };
    render(
      <VanguardThemeProvider config={{ components: { Button: { size: ButtonSizes.small } } }}>
        <DefaultsProbe props={props} name="Input" />
      </VanguardThemeProvider>,
    );
    expect(seen[0]).toBe(props);
  });

  test('fills only undefined props; a defined instance prop wins; keys passed as undefined are kept', () => {
    const config = { components: { Button: { size: ButtonSizes.small, rounded: true } } };
    render(
      <VanguardThemeProvider config={config}>
        <DefaultsProbe props={{ size: undefined, pressed: undefined }} />
        <DefaultsProbe props={{ size: ButtonSizes.large, rounded: false }} />
      </VanguardThemeProvider>,
    );
    expect(seen[0]).toEqual({ size: 'small', rounded: true, pressed: undefined });
    expect(Object.hasOwn(seen[0] as object, 'pressed')).toBe(true);
    expect(seen[1]).toEqual({ size: 'large', rounded: false });
  });

  test('the legacy useThemeDefaultProps seam maps Mui<Name> to the <Name> knobs', () => {
    render(
      <VanguardThemeProvider config={{ components: { Button: { size: ButtonSizes.small } } }}>
        <LegacyProbe />
      </VanguardThemeProvider>,
    );
    expect(seen[0]).toEqual({ size: 'small' });
  });
});

describe('useVanguardBehaviour', () => {
  test('reads the preset value without config and the knob value with it', () => {
    render(<BehaviourProbe />);
    render(
      <VanguardThemeProvider config={{ preset: 'classic', behaviour: { 'button.hoverIconGrow': false } }}>
        <BehaviourProbe />
      </VanguardThemeProvider>,
    );
    expect(seen).toEqual([VANGUARD_PRESETS.classic.behaviour['button.hoverIconGrow'], false]);
  });
});

/** D10: the preset and rc-webapp's `body[data-design-language]` are one switch, in both directions. */
const Counter = () => {
  const [count, setCount] = React.useState(0);
  return (
    <button type="button" data-testid="counter" onClick={() => setCount((c) => c + 1)}>
      {count}
    </button>
  );
};

const FlagText = () => <span>{String(useHasDesignLanguageAttribute())}</span>;

const ToneGlyphProbe = () => {
  seen.push(useVanguardBehaviour('infoBox.toneGlyphOnly'));
  return null;
};

describe('knobs whose presets differ follow the switch without a config', () => {
  test('behaviour infoBox.toneGlyphOnly: no provider, the body attribute decides, live', async () => {
    render(<ToneGlyphProbe />);
    expect(seen.at(-1)).toBe(false);
    await act(async () => {
      document.body.setAttribute(VANGUARD_PRESET_ATTRIBUTE, 'default');
      await Promise.resolve();
    });
    expect(seen.at(-1)).toBe(true);
  });

  test('knobs equal in both presets never subscribe: Button reads stay zero-cost', () => {
    render(<BehaviourProbe />);
    const before = seen.length;
    act(() => document.body.setAttribute(VANGUARD_PRESET_ATTRIBUTE, ''));
    expect(seen.length).toBe(before);
  });

  test('a config still wins over the switch', () => {
    document.body.setAttribute(VANGUARD_PRESET_ATTRIBUTE, 'default');
    render(
      <VanguardThemeProvider config={{ behaviour: { 'infoBox.toneGlyphOnly': false } }}>
        <ToneGlyphProbe />
      </VanguardThemeProvider>,
    );
    expect(seen.at(-1)).toBe(false);
  });
});

describe('server render of body-hook branches (R1-10 F5)', () => {
  test('a default-preset config renders the design-language branch on the server; no config stays classic', () => {
    expect(
      renderToString(
        <VanguardThemeProvider config={{ preset: 'designLanguage' }}>
          <FlagText />
        </VanguardThemeProvider>,
      ),
    ).toContain('true');
    expect(
      renderToString(
        <VanguardThemeProvider config={{ preset: 'classic' }}>
          <FlagText />
        </VanguardThemeProvider>,
      ),
    ).toContain('false');
    expect(renderToString(<FlagText />)).toContain('false');
  });
});

describe('VanguardThemeProvider tree shape (R1-10 F4)', () => {
  test('adding or removing the config keeps the children mounted (local state survives)', () => {
    const { getByTestId, rerender } = render(
      <VanguardThemeProvider>
        <Counter />
      </VanguardThemeProvider>,
    );
    act(() => getByTestId('counter').click());
    expect(getByTestId('counter')).toHaveTextContent('1');
    rerender(
      <VanguardThemeProvider config={{}}>
        <Counter />
      </VanguardThemeProvider>,
    );
    expect(getByTestId('counter')).toHaveTextContent('1');
    rerender(
      <VanguardThemeProvider>
        <Counter />
      </VanguardThemeProvider>,
    );
    expect(getByTestId('counter')).toHaveTextContent('1');
  });
});

describe('preset switch = body[data-design-language]', () => {
  const body = document.body;
  const on = () => body.hasAttribute(VANGUARD_PRESET_ATTRIBUTE);

  test('the switch is the design-language body attribute, presence selects designLanguage', () => {
    expect(VANGUARD_PRESET_SWITCH).toMatchObject({
      element: 'body',
      attribute: 'data-design-language',
      presence: 'designLanguage',
    });
  });

  test('no config: the body is not touched', () => {
    body.setAttribute(VANGUARD_PRESET_ATTRIBUTE, '');
    render(<VanguardThemeProvider>x</VanguardThemeProvider>);
    expect(on()).toBe(true);
    body.removeAttribute(VANGUARD_PRESET_ATTRIBUTE);
    render(<VanguardThemeProvider>y</VanguardThemeProvider>);
    expect(on()).toBe(false);
  });

  test('preset -> attribute: default sets it, classic (owning the switch) removes it, unmount restores the previous state', () => {
    const dl = render(<VanguardThemeProvider config={{ preset: 'designLanguage' }}>x</VanguardThemeProvider>);
    expect(on()).toBe(true);
    dl.unmount();
    expect(on()).toBe(false);
    body.setAttribute(VANGUARD_PRESET_ATTRIBUTE, '');
    // a host-set attribute is only removed by a provider that owns the switch (W3; (d) below)
    const classic = render(
      <VanguardThemeProvider config={{ preset: 'classic', ownSwitch: true }}>x</VanguardThemeProvider>,
    );
    expect(on()).toBe(false);
    classic.unmount();
    expect(on()).toBe(true);
  });

  test('two driving providers share the attribute: it stays until the last one unmounts (R1-10 F1)', () => {
    const a = render(<VanguardThemeProvider config={{ preset: 'designLanguage' }}>a</VanguardThemeProvider>);
    const b = render(
      <VanguardThemeProvider config={{ preset: 'designLanguage' }}>
        <PresetProbe />
      </VanguardThemeProvider>,
    );
    expect(on()).toBe(true);
    a.unmount();
    expect(on()).toBe(true);
    seen.length = 0;
    b.rerender(
      <VanguardThemeProvider config={{ preset: 'designLanguage' }}>
        <PresetProbe />
      </VanguardThemeProvider>,
    );
    expect(seen.at(-1)).toBe('designLanguage');
    b.unmount();
    expect(on()).toBe(false);
  });

  test('the most recent driver wins; when it unmounts the remaining driver applies again (R1-10 F1)', () => {
    const outer = render(
      <VanguardThemeProvider config={{ preset: 'designLanguage' }}>
        <PresetProbe />
      </VanguardThemeProvider>,
    );
    const inner = render(<VanguardThemeProvider config={{ preset: 'classic' }}>i</VanguardThemeProvider>);
    expect(on()).toBe(false);
    inner.unmount();
    expect(on()).toBe(true);
    outer.unmount();
    expect(on()).toBe(false);
  });

  test('a host write of the same value under the last driver is kept on unmount (R1-12 F6)', () => {
    const driver = render(<VanguardThemeProvider config={{ preset: 'designLanguage' }}>x</VanguardThemeProvider>);
    expect(on()).toBe(true);
    body.setAttribute(VANGUARD_PRESET_ATTRIBUTE, '');
    driver.unmount();
    expect(on()).toBe(true);
  });

  test('a host write under a driving provider: context follows the attribute, so CSS and context agree (R1-10 F1)', async () => {
    render(
      <VanguardThemeProvider config={{ preset: 'designLanguage' }}>
        <PresetProbe />
      </VanguardThemeProvider>,
    );
    expect(seen.at(-1)).toBe('designLanguage');
    await act(async () => {
      body.removeAttribute(VANGUARD_PRESET_ATTRIBUTE);
      await Promise.resolve();
    });
    expect(on()).toBe(false);
    expect(seen.at(-1)).toBe('classic');
  });

  test('attribute -> preset: an externally set attribute (the app flag) selects the preset, live', async () => {
    render(
      <VanguardThemeProvider config={{}}>
        <PresetProbe />
      </VanguardThemeProvider>,
    );
    expect(on()).toBe(false);
    expect(seen.at(-1)).toBe('classic');
    await act(async () => body.toggleAttribute(VANGUARD_PRESET_ATTRIBUTE, true));
    expect(seen.at(-1)).toBe('designLanguage');
    await act(async () => body.toggleAttribute(VANGUARD_PRESET_ATTRIBUTE, false));
    expect(seen.at(-1)).toBe('classic');
  });

  test('attribute set before mount is read on the first render', () => {
    body.setAttribute(VANGUARD_PRESET_ATTRIBUTE, '');
    render(
      <VanguardThemeProvider config={{}}>
        <PresetProbe />
      </VanguardThemeProvider>,
    );
    expect(seen[0]).toBe('designLanguage');
  });

  test("G1's useHasDesignLanguageAttribute agrees with the preset the provider sets", () => {
    render(
      <VanguardThemeProvider config={{ preset: 'designLanguage' }}>
        <FlagProbe />
      </VanguardThemeProvider>,
    );
    expect(seen.at(-1)).toBe(true);
  });

  test('read / write / subscribe helpers on the switch', async () => {
    expect(readPresetSwitch()).toBe('classic');
    const undo = writePresetSwitch('designLanguage');
    expect(readPresetSwitch()).toBe('designLanguage');
    undo();
    expect(on()).toBe(false);
    const calls: (string | null)[] = [];
    const stop = subscribePresetSwitch(() => calls.push(readPresetSwitch()));
    body.toggleAttribute(VANGUARD_PRESET_ATTRIBUTE, true);
    await Promise.resolve();
    body.toggleAttribute(VANGUARD_PRESET_ATTRIBUTE, false);
    await Promise.resolve();
    stop();
    expect(calls).toEqual(['designLanguage', 'classic']);
  });

  // W3 (real app): a classic provider nested in rc-webapp switched the host's design-language flag off app-wide
  test('W3 probe (a): a host-set attribute survives a classic provider, mount and unmount', () => {
    body.setAttribute(VANGUARD_PRESET_ATTRIBUTE, '');
    const classic = render(
      <VanguardThemeProvider config={{ preset: 'classic' }}>
        <PresetProbe />
      </VanguardThemeProvider>,
    );
    expect(body.getAttribute(VANGUARD_PRESET_ATTRIBUTE)).toBe('');
    // CSS shows the host's look, so the context reports it too
    expect(seen.at(-1)).toBe('designLanguage');
    classic.unmount();
    expect(body.getAttribute(VANGUARD_PRESET_ATTRIBUTE)).toBe('');
  });

  test('(a) a provider never overwrites a host value: a driving provider keeps a host value as is', () => {
    body.setAttribute(VANGUARD_PRESET_ATTRIBUTE, 'host');
    const driver = render(<VanguardThemeProvider config={{ preset: 'designLanguage' }}>x</VanguardThemeProvider>);
    expect(body.getAttribute(VANGUARD_PRESET_ATTRIBUTE)).toBe('host');
    driver.unmount();
    expect(body.getAttribute(VANGUARD_PRESET_ATTRIBUTE)).toBe('host');
  });

  test('(b) only what the provider wrote is restored: its own write goes on unmount, a later host value stays', () => {
    const a = render(<VanguardThemeProvider config={{ preset: 'designLanguage' }}>x</VanguardThemeProvider>);
    expect(on()).toBe(true);
    a.unmount();
    expect(on()).toBe(false);
    const b = render(<VanguardThemeProvider config={{ preset: 'designLanguage' }}>x</VanguardThemeProvider>);
    body.setAttribute(VANGUARD_PRESET_ATTRIBUTE, 'host');
    b.unmount();
    expect(body.getAttribute(VANGUARD_PRESET_ATTRIBUTE)).toBe('host');
  });

  test('(c) nested providers under a host value do not fight; the last unmount leaves the host state', () => {
    body.setAttribute(VANGUARD_PRESET_ATTRIBUTE, '');
    const outer = render(<VanguardThemeProvider config={{ preset: 'classic' }}>o</VanguardThemeProvider>);
    const inner = render(<VanguardThemeProvider config={{ preset: 'designLanguage' }}>i</VanguardThemeProvider>);
    const innermost = render(<VanguardThemeProvider config={{ preset: 'classic' }}>c</VanguardThemeProvider>);
    expect(body.getAttribute(VANGUARD_PRESET_ATTRIBUTE)).toBe('');
    innermost.unmount();
    inner.unmount();
    expect(body.getAttribute(VANGUARD_PRESET_ATTRIBUTE)).toBe('');
    outer.unmount();
    expect(body.getAttribute(VANGUARD_PRESET_ATTRIBUTE)).toBe('');
  });

  test('(d) ownSwitch: the provider claims the switch over a host value and restores that value on unmount', () => {
    body.setAttribute(VANGUARD_PRESET_ATTRIBUTE, 'host');
    const owner = render(
      <VanguardThemeProvider config={{ preset: 'classic', ownSwitch: true }}>
        <PresetProbe />
      </VanguardThemeProvider>,
    );
    expect(on()).toBe(false);
    expect(seen.at(-1)).toBe('classic');
    owner.unmount();
    expect(body.getAttribute(VANGUARD_PRESET_ATTRIBUTE)).toBe('host');
  });

  test('(e) owner nested in a non-owner (R1-24 F1): the owner leaving hands the switch back with the host value', () => {
    body.setAttribute(VANGUARD_PRESET_ATTRIBUTE, '');
    const outer = render(<VanguardThemeProvider config={{ preset: 'classic' }}>o</VanguardThemeProvider>);
    expect(body.getAttribute(VANGUARD_PRESET_ATTRIBUTE)).toBe('');
    const inner = render(
      <VanguardThemeProvider config={{ preset: 'default', ownSwitch: true }}>i</VanguardThemeProvider>,
    );
    expect(body.getAttribute(VANGUARD_PRESET_ATTRIBUTE)).toBe('default');
    inner.unmount();
    expect(body.getAttribute(VANGUARD_PRESET_ATTRIBUTE)).toBe('');
    outer.unmount();
    expect(body.getAttribute(VANGUARD_PRESET_ATTRIBUTE)).toBe('');
  });

  test('(e2) without a host value the non-owner takes the switch back after the owner leaves', () => {
    const outer = render(<VanguardThemeProvider config={{ preset: 'designLanguage' }}>o</VanguardThemeProvider>);
    expect(body.getAttribute(VANGUARD_PRESET_ATTRIBUTE)).toBe('');
    const inner = render(
      <VanguardThemeProvider config={{ preset: 'default', ownSwitch: true }}>i</VanguardThemeProvider>,
    );
    expect(body.getAttribute(VANGUARD_PRESET_ATTRIBUTE)).toBe('default');
    inner.unmount();
    expect(body.getAttribute(VANGUARD_PRESET_ATTRIBUTE)).toBe('');
    outer.unmount();
    expect(body.hasAttribute(VANGUARD_PRESET_ATTRIBUTE)).toBe(false);
  });

  test('value mode still works for another switch (html, attribute value names the preset)', () => {
    const sw: VanguardPresetSwitch = { element: 'html', attribute: 'data-vg-preset', presence: null };
    expect(readPresetSwitch(sw)).toBeNull();
    const undo = writePresetSwitch('classic', sw);
    expect(document.documentElement.getAttribute('data-vg-preset')).toBe('classic');
    expect(readPresetSwitch(sw)).toBe('classic');
    undo();
    expect(document.documentElement.hasAttribute('data-vg-preset')).toBe(false);
  });
});

describe('Button through the engine', () => {
  const button = (container: HTMLElement) => container.querySelector('button') as HTMLButtonElement;
  const markup = (ui: React.ReactElement) => render(ui).container.innerHTML;

  const samples: React.ReactElement[] = [
    <Button key="a" testId="b">
      Save
    </Button>,
    <Button key="b" testId="b" icon={IconNames.add} iconLargeOnHover>
      Add
    </Button>,
    <Button key="c" testId="b" size={ButtonSizes.small} rounded textWrap="wrap">
      Small
    </Button>,
  ];

  test.each(samples.map((s, i) => [i, s]))(
    'sample %i: same markup without config, with {} and with classic',
    (_i, el) => {
      const plain = markup(el as React.ReactElement);
      expect(markup(<VanguardThemeProvider>{el}</VanguardThemeProvider>)).toBe(plain);
      expect(markup(<VanguardThemeProvider config={{}}>{el}</VanguardThemeProvider>)).toBe(plain);
      expect(markup(<VanguardThemeProvider config={{ preset: 'classic' }}>{el}</VanguardThemeProvider>)).toBe(plain);
    },
  );

  test('a default-prop knob applies (components.Button.size)', () => {
    const { container } = render(
      <VanguardThemeProvider config={{ components: { Button: { size: ButtonSizes.small } } }}>
        <Button>Save</Button>
      </VanguardThemeProvider>,
    );
    expect(button(container)).toHaveClass(styles.sizeSmall);
    expect(button(container)).not.toHaveClass(styles.sizeMedium);
  });

  test('the instance prop wins over the knob', () => {
    const { container } = render(
      <VanguardThemeProvider config={{ components: { Button: { size: ButtonSizes.small } } }}>
        <Button size={ButtonSizes.large}>Save</Button>
      </VanguardThemeProvider>,
    );
    expect(button(container)).toHaveClass(styles.sizeLarge);
    expect(button(container)).not.toHaveClass(styles.sizeSmall);
  });

  test('an explicit legacy shape wins over the rounded knob (R1-10 F7)', () => {
    const { container } = render(
      <VanguardThemeProvider config={{ components: { Button: { rounded: true } } }}>
        <Button shape="default">Save</Button>
        <Button shape="round">Go</Button>
        <Button>Plain</Button>
      </VanguardThemeProvider>,
    );
    const [explicitDefault, explicitRound, plain] = container.querySelectorAll('button');
    expect(explicitDefault).not.toHaveClass(styles.shapeRound);
    expect(explicitRound).toHaveClass(styles.shapeRound);
    expect(plain).toHaveClass(styles.shapeRound);
  });

  test('behaviour knob button.hoverIconGrow: classic keeps the hover icon swap, false renders one plain icon', () => {
    const el = (
      <Button icon={IconNames.add} iconLargeOnHover>
        Add
      </Button>
    );
    const classic = render(<VanguardThemeProvider config={{ preset: 'classic' }}>{el}</VanguardThemeProvider>);
    expect(classic.container.querySelector(`.${styles.iconOnHoverContainer}`)).not.toBeNull();
    const off = render(
      <VanguardThemeProvider config={{ preset: 'classic', behaviour: { 'button.hoverIconGrow': false } }}>
        {el}
      </VanguardThemeProvider>,
    );
    expect(off.container.querySelector(`.${styles.iconOnHoverContainer}`)).toBeNull();
    expect(off.container.querySelector('button')).not.toBeNull();
  });
});

describe('three presets (1.3 Option A): classic | designLanguage | default (shadcn-like)', () => {
  const body = document.body;
  const value = () => body.getAttribute(VANGUARD_PRESET_ATTRIBUTE);

  test('the switch: absent = classic, present = designLanguage, value default = the Default look', () => {
    expect(VANGUARD_PRESET_SWITCH).toEqual({
      element: 'body',
      attribute: 'data-design-language',
      presence: 'designLanguage',
      absent: 'classic',
      values: { default: 'default' },
    });
    expect(Object.keys(VANGUARD_PRESETS).sort()).toEqual(['classic', 'default', 'designLanguage']);
  });

  test('read: absent, the legacy empty value, any other value, and default', () => {
    expect(readPresetSwitch()).toBe('classic');
    for (const [attr, preset] of [
      ['', 'designLanguage'],
      ['true', 'designLanguage'],
      ['designLanguage', 'designLanguage'],
      ['default', 'default'],
    ] as const) {
      body.setAttribute(VANGUARD_PRESET_ATTRIBUTE, attr);
      expect(readPresetSwitch(), attr).toBe(preset);
    }
  });

  test('write: default writes its own value, designLanguage writes the legacy empty value, classic removes; undo restores', () => {
    const undoDefault = writePresetSwitch('default');
    expect(value()).toBe('default');
    const undoDl = writePresetSwitch('designLanguage');
    expect(value()).toBe('');
    undoDl();
    expect(value()).toBe('default');
    undoDefault();
    expect(value()).toBeNull();
    body.setAttribute(VANGUARD_PRESET_ATTRIBUTE, 'host');
    const undoDl2 = writePresetSwitch('designLanguage');
    expect(value()).toBe('host');
    undoDl2();
    expect(value()).toBe('host');
  });

  test('no config resolves classic; the provider writes the default look value and the body hooks see the design language', () => {
    expect(resolveVanguardConfig().preset).toBe('classic');
    const tree = render(
      <VanguardThemeProvider config={{ preset: 'default' }}>
        <PresetProbe />
        <FlagProbe />
      </VanguardThemeProvider>,
    );
    expect(value()).toBe('default');
    expect(seen).toContain('default');
    expect(seen.at(-1)).toBe(true);
    tree.unmount();
    expect(value()).toBeNull();
  });

  test('server render: a default or designLanguage config renders the design-language branch; classic does not', () => {
    const html = (config: VanguardProjectConfig) =>
      renderToString(
        <VanguardThemeProvider config={config}>
          <FlagProbe />
        </VanguardThemeProvider>,
      );
    seen.length = 0;
    html({ preset: 'default' });
    html({ preset: 'designLanguage' });
    html({ preset: 'classic' });
    expect(seen).toEqual([true, true, false]);
  });
});

const W3_BEHAVIOUR = [
  'flatPage.backLink',
  'modal.headerIconCircle',
  'infoBox.toneGlyphOnly',
  'confirmModal.dangerSolid',
] as const;
type W3Snapshot = { behaviour: Record<string, unknown>; minRows: unknown };
/** What the last KnobsProbe render saw. */
const w3Seen: { last?: W3Snapshot } = {};
const KnobsProbe = () => {
  const backLink = useVanguardBehaviour('flatPage.backLink');
  const headerIconCircle = useVanguardBehaviour('modal.headerIconCircle');
  const toneGlyphOnly = useVanguardBehaviour('infoBox.toneGlyphOnly');
  const dangerSolid = useVanguardBehaviour('confirmModal.dangerSolid');
  const { minRows } = useComponentDefaults('Textarea', {} as { minRows?: number });
  w3Seen.last = {
    behaviour: {
      'flatPage.backLink': backLink,
      'modal.headerIconCircle': headerIconCircle,
      'infoBox.toneGlyphOnly': toneGlyphOnly,
      'confirmModal.dangerSolid': dangerSolid,
    },
    minRows,
  };
  return null;
};

describe('W3: behaviour and component-default knobs follow the host switch under an explicit preset config', () => {
  const body = document.body;
  const BEHAVIOUR = W3_BEHAVIOUR;
  type Snapshot = W3Snapshot;
  const expected = (preset: keyof typeof VANGUARD_PRESETS): Snapshot => ({
    behaviour: Object.fromEntries(
      BEHAVIOUR.map((k) => [k, VANGUARD_PRESETS[preset].behaviour[k as keyof VanguardBehaviourKnobs]]),
    ),
    minRows: (VANGUARD_PRESETS[preset].components as { Textarea?: { minRows?: number } }).Textarea?.minRows,
  });
  const mount = (config: VanguardProjectConfig) =>
    render(
      <VanguardThemeProvider config={config}>
        <KnobsProbe />
      </VanguardThemeProvider>,
    );

  // Classic and the design language share every value since classic took over the back link; only the default look differs.
  test('the knobs differ between the looks (the test can see a pin)', () => {
    expect(expected('classic')).toEqual(expected('designLanguage'));
    expect(expected('classic')).not.toEqual(expected('default'));
    expect(expected('classic').minRows).toBeUndefined();
    expect(expected('default').minRows).toBe(1);
    // The bare tone glyph is the default look's only: the design language keeps the classic InfoBox icon.
    expect(
      (['classic', 'designLanguage', 'default'] as const).map((p) => expected(p).behaviour['infoBox.toneGlyphOnly']),
    ).toEqual([false, false, true]);
  });

  test.each([
    ['', 'designLanguage'],
    ['default', 'default'],
    [null, 'classic'],
  ] as const)('preset classic + host attribute %j -> %s values', (attr, preset) => {
    if (attr !== null) body.setAttribute(VANGUARD_PRESET_ATTRIBUTE, attr);
    mount({ preset: 'classic' });
    expect(w3Seen.last).toEqual(expected(preset));
    expect(body.getAttribute(VANGUARD_PRESET_ATTRIBUTE)).toBe(attr);
  });

  test('host flips the attribute live under preset classic: the knobs follow', async () => {
    mount({ preset: 'classic' });
    expect(w3Seen.last).toEqual(expected('classic'));
    await act(async () => body.setAttribute(VANGUARD_PRESET_ATTRIBUTE, ''));
    expect(w3Seen.last).toEqual(expected('designLanguage'));
    await act(async () => body.setAttribute(VANGUARD_PRESET_ATTRIBUTE, 'default'));
    expect(w3Seen.last).toEqual(expected('default'));
  });

  test('ownSwitch: the config wins over the host attribute', () => {
    body.setAttribute(VANGUARD_PRESET_ATTRIBUTE, 'default');
    mount({ preset: 'classic', ownSwitch: true });
    expect(w3Seen.last).toEqual(expected('classic'));
    expect(body.hasAttribute(VANGUARD_PRESET_ATTRIBUTE)).toBe(false);
  });
});
