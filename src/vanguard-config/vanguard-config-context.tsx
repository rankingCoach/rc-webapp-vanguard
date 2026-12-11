// Cascade layers + the presets' token part. The WordPress build swaps this import for the .wordpress variant
// (vite.config.wordpress.ts, plugin `vanguard-tokens-wordpress`): classic there unless data-vg-preset="default".
import './vanguard-tokens.generated.css';
import { createContext, useContext, useEffect, useLayoutEffect } from 'react';
import {
  type ResolvedVanguardConfig,
  resolveVanguardConfig,
  type VanguardBehaviourKnobs,
  type VanguardComponentDefaults,
  type VanguardPreset,
} from './vanguard-config';

/** `<html data-vg-preset>`: the switch the presets' token CSS reads. */
export const VANGUARD_PRESET_ATTRIBUTE = 'data-vg-preset';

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

const useClientLayoutEffect = typeof document === 'undefined' ? useEffect : useLayoutEffect;

/**
 * Sets `<html data-vg-preset>` while mounted (before paint) and restores the previous value on unmount. `undefined`
 * (no config passed): touches nothing.
 */
export const useVanguardPresetAttribute = (preset: VanguardPreset | undefined) => {
  useClientLayoutEffect(() => {
    if (!preset) return;
    const root = document.documentElement;
    const previous = root.getAttribute(VANGUARD_PRESET_ATTRIBUTE);
    root.setAttribute(VANGUARD_PRESET_ATTRIBUTE, preset);
    return () => {
      if (root.getAttribute(VANGUARD_PRESET_ATTRIBUTE) !== preset) return;
      if (previous === null) root.removeAttribute(VANGUARD_PRESET_ATTRIBUTE);
      else root.setAttribute(VANGUARD_PRESET_ATTRIBUTE, previous);
    };
  }, [preset]);
};
