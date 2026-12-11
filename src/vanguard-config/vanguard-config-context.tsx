// Cascade layers + the presets' token part. The WordPress build swaps this import for the .wordpress variant
// (vite.config.wordpress.ts, plugin `vanguard-tokens-wordpress`): classic there unless the switch selects default.
import './vanguard-tokens.generated.css';
import { createContext, useContext, useEffect, useLayoutEffect, useSyncExternalStore } from 'react';
import { VANGUARD_PRESET_SWITCH } from './knobs.generated';
import {
  type ResolvedVanguardConfig,
  resolveVanguardConfig,
  type VanguardBehaviourKnobs,
  type VanguardComponentDefaults,
  type VanguardPreset,
} from './vanguard-config';

/**
 * The DOM switch between the looks (registry `switch`, generated): element, attribute, and `presence` (null = the
 * attribute's value names the preset; a preset name = the attribute's presence selects it, its absence the other one,
 * as the design language's `body[data-design-language]` does). The token CSS and the provider both read this one value.
 */
export type VanguardPresetSwitch = {
  readonly element: 'html' | 'body';
  readonly attribute: string;
  readonly presence: VanguardPreset | null;
};
export const VANGUARD_PRESET_ATTRIBUTE = VANGUARD_PRESET_SWITCH.attribute;

/** No config anywhere: a module constant, so components that read it never re-render because of it. */
const NO_CONFIG: ResolvedVanguardConfig = Object.freeze(resolveVanguardConfig());

export const VanguardConfigContext = createContext<ResolvedVanguardConfig>(NO_CONFIG);

/**
 * Component default-prop knobs. Returns `props` itself when nothing applies (no config, no entry for the component,
 * or every knobbed prop passed on the instance); otherwise a copy with only the missing (`undefined`) props filled.
 * A prop passed on the instance always wins. In-code defaults stay in the component as the last resort.
 */
export const useComponentDefaults = <P extends object>(
  name: keyof VanguardComponentDefaults | (string & {}),
  props: P,
): P => {
  const defaults = (
    useContext(VanguardConfigContext).components as Record<string, Record<string, unknown> | undefined>
  )[name];
  if (!defaults) return props;
  const given = props as Record<string, unknown>;
  let out: Record<string, unknown> | undefined;
  for (const key in defaults) {
    if (given[key] === undefined && defaults[key] !== undefined) {
      out ??= { ...given };
      out[key] = defaults[key];
    }
  }
  return (out ?? props) as P;
};

/** Behaviour knob value: preset ⊕ config, or the bundle's preset without a config. */
export const useVanguardBehaviour = <K extends keyof VanguardBehaviourKnobs>(knob: K): VanguardBehaviourKnobs[K] =>
  useContext(VanguardConfigContext).behaviour[knob];

/** The active preset: the config's, else the one the DOM switch selects, else the bundle's. */
export const useVanguardPreset = (): VanguardPreset => useContext(VanguardConfigContext).preset;

const useClientLayoutEffect = typeof document === 'undefined' ? useEffect : useLayoutEffect;
const SWITCH = VANGUARD_PRESET_SWITCH as VanguardPresetSwitch;
const otherPreset = (preset: VanguardPreset): VanguardPreset => (preset === 'default' ? 'classic' : 'default');
const switchElement = (sw: VanguardPresetSwitch): HTMLElement | null =>
  typeof document === 'undefined' ? null : sw.element === 'body' ? document.body : document.documentElement;

/** The preset the DOM switch selects now; null when it selects none (value mode, attribute absent or unknown). */
export const readPresetSwitch = (sw: VanguardPresetSwitch = SWITCH): VanguardPreset | null => {
  const el = switchElement(sw);
  if (!el) return null;
  if (sw.presence) return el.hasAttribute(sw.attribute) ? sw.presence : otherPreset(sw.presence);
  const value = el.getAttribute(sw.attribute);
  return value === 'default' || value === 'classic' ? value : null;
};

/** Points the DOM switch at `preset`; returns the undo (restores the previous state if nobody changed it since). */
export const writePresetSwitch = (preset: VanguardPreset, sw: VanguardPresetSwitch = SWITCH): (() => void) => {
  const el = switchElement(sw);
  if (!el) return () => {};
  if (sw.presence) {
    const had = el.hasAttribute(sw.attribute);
    const want = preset === sw.presence;
    el.toggleAttribute(sw.attribute, want);
    return () => {
      if (el.hasAttribute(sw.attribute) === want) el.toggleAttribute(sw.attribute, had);
    };
  }
  const previous = el.getAttribute(sw.attribute);
  el.setAttribute(sw.attribute, preset);
  return () => {
    if (el.getAttribute(sw.attribute) !== preset) return;
    if (previous === null) el.removeAttribute(sw.attribute);
    else el.setAttribute(sw.attribute, previous);
  };
};

/** Calls `onChange` whenever someone else flips the switch (e.g. the app's design-language flag on `<body>`). */
export const subscribePresetSwitch = (onChange: () => void, sw: VanguardPresetSwitch = SWITCH): (() => void) => {
  const el = switchElement(sw);
  if (!el || typeof MutationObserver === 'undefined') return () => {};
  const observer = new MutationObserver(onChange);
  observer.observe(el, { attributes: true, attributeFilter: [sw.attribute] });
  return () => observer.disconnect();
};

const subscribeSwitch = (onChange: () => void) => subscribePresetSwitch(onChange);
const readSwitch = () => readPresetSwitch();
const subscribeNothing = () => () => {};
const readNothing = () => null;

/**
 * Provider side of the switch. `drive` (the config names a preset): the provider points the switch at it while mounted
 * (before paint) and undoes that on unmount. `follow` (a config without preset): the provider follows the switch as
 * someone else sets it. Neither (no config): the DOM is neither read nor written. Returns the preset in force, or null.
 */
export const useVanguardPresetSwitch = (drive: VanguardPreset | undefined, follow: boolean): VanguardPreset | null => {
  useClientLayoutEffect(() => (drive ? writePresetSwitch(drive) : undefined), [drive]);
  const external = useSyncExternalStore(
    follow ? subscribeSwitch : subscribeNothing,
    follow ? readSwitch : readNothing,
    readNothing,
  );
  return drive ?? external;
};
