import '@testing-library/jest-dom/vitest';

import styles from '@vanguard/Button/Button.module.scss';
import { act, render } from '@test-utils/test-utils';
import { Button, ButtonSizes } from '@vanguard/Button/Button';
import { IconNames } from '@vanguard/Icon/IconNames';
import { VanguardThemeProvider } from '@vanguard/VanguardThemeProvider/VanguardThemeProvider';
import React from 'react';
import { afterEach, describe, expect, test } from 'vitest';
import { useThemeDefaultProps } from '../core/_internal/theme-default-props';
import { VANGUARD_PRESETS } from './knobs.generated';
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
afterEach(() => document.documentElement.removeAttribute(VANGUARD_PRESET_ATTRIBUTE));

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
const BehaviourProbe = () => {
  seen.push(useVanguardBehaviour('button.hoverIconGrow'));
  return null;
};

describe('resolveVanguardConfig', () => {
  test('no config: the library bundle preset (default) with its full behaviour map', () => {
    const r = resolveVanguardConfig();
    expect(r.preset).toBe('default');
    expect(r.behaviour).toEqual(VANGUARD_PRESETS.default.behaviour);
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
    expect(r.components.Button).toEqual({ ...VANGUARD_PRESETS.classic.components, size: 'small' });
  });

  test('defineVanguardConfig is a typed identity', () => {
    const c: VanguardProjectConfig = { preset: 'classic' };
    expect(defineVanguardConfig(c)).toBe(c);
  });

  test('at this stage every knob has default = classic: both presets are identical', () => {
    expect(VANGUARD_PRESETS.classic).toEqual(VANGUARD_PRESETS.default);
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
    expect(seen).toEqual([VANGUARD_PRESETS.default.behaviour['button.hoverIconGrow'], false]);
  });
});

describe('preset attribute', () => {
  const html = document.documentElement;

  test('no config: <html> is not touched', () => {
    render(<VanguardThemeProvider>x</VanguardThemeProvider>);
    expect(html.hasAttribute(VANGUARD_PRESET_ATTRIBUTE)).toBe(false);
  });

  test('config sets data-vg-preset while mounted and restores the previous value on unmount', () => {
    html.setAttribute(VANGUARD_PRESET_ATTRIBUTE, 'default');
    const view = render(<VanguardThemeProvider config={{ preset: 'classic' }}>x</VanguardThemeProvider>);
    expect(html.getAttribute(VANGUARD_PRESET_ATTRIBUTE)).toBe('classic');
    view.unmount();
    expect(html.getAttribute(VANGUARD_PRESET_ATTRIBUTE)).toBe('default');
  });

  test('a config without preset writes nothing and resolves the bundle default', () => {
    render(
      <VanguardThemeProvider config={{}}>
        <PresetProbe />
      </VanguardThemeProvider>,
    );
    expect(html.hasAttribute(VANGUARD_PRESET_ATTRIBUTE)).toBe(false);
    expect(seen.at(-1)).toBe('default');
  });

  test('a config without preset follows the switch when something else sets it (external driver)', async () => {
    render(
      <VanguardThemeProvider config={{ behaviour: {} }}>
        <PresetProbe />
      </VanguardThemeProvider>,
    );
    await act(async () => html.setAttribute(VANGUARD_PRESET_ATTRIBUTE, 'classic'));
    expect(seen.at(-1)).toBe('classic');
    await act(async () => html.setAttribute(VANGUARD_PRESET_ATTRIBUTE, 'default'));
    expect(seen.at(-1)).toBe('default');
    await act(async () => html.removeAttribute(VANGUARD_PRESET_ATTRIBUTE));
    expect(seen.at(-1)).toBe('default');
  });

  test('an external switch already set before mount is read on the first render', () => {
    html.setAttribute(VANGUARD_PRESET_ATTRIBUTE, 'classic');
    render(
      <VanguardThemeProvider config={{}}>
        <PresetProbe />
      </VanguardThemeProvider>,
    );
    expect(seen[0]).toBe('classic');
  });
});

describe('presence-mode switch (the design language: body[data-design-language] present = default look)', () => {
  const DL: VanguardPresetSwitch = { element: 'body', attribute: 'data-design-language', presence: 'default' };
  afterEach(() => document.body.removeAttribute(DL.attribute));

  test('reads: attribute present = default, absent = classic', () => {
    expect(readPresetSwitch(DL)).toBe('classic');
    document.body.setAttribute(DL.attribute, '');
    expect(readPresetSwitch(DL)).toBe('default');
  });

  test('writes and undoes: classic removes the attribute, default adds it, undo restores', () => {
    document.body.setAttribute(DL.attribute, '');
    const undo = writePresetSwitch('classic', DL);
    expect(document.body.hasAttribute(DL.attribute)).toBe(false);
    undo();
    expect(document.body.hasAttribute(DL.attribute)).toBe(true);
    const undo2 = writePresetSwitch('default', DL);
    expect(document.body.hasAttribute(DL.attribute)).toBe(true);
    undo2();
  });

  test('notices an external flip (the app toggling the flag)', async () => {
    const calls: (string | null)[] = [];
    const stop = subscribePresetSwitch(() => calls.push(readPresetSwitch(DL)), DL);
    document.body.toggleAttribute(DL.attribute, true);
    await Promise.resolve();
    document.body.toggleAttribute(DL.attribute, false);
    await Promise.resolve();
    stop();
    expect(calls).toEqual(['default', 'classic']);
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
