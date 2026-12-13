// Cascade layers + the presets' token part. The WordPress build swaps this import for the .wordpress variant
// (vite.config.wordpress.ts, plugin `vanguard-tokens-wordpress`): classic there unless the switch selects default.
import './vanguard-tokens.generated.css';
import { useContext, useEffect, useLayoutEffect, useState, useSyncExternalStore } from 'react';
import { VANGUARD_PRESET_SWITCH, VANGUARD_PRESETS } from './knobs.generated';
import {
  type ResolvedVanguardConfig,
  resolveVanguardConfig,
  type VanguardBehaviourKnobs,
  type VanguardComponentDefaults,
  type VanguardPreset,
} from './vanguard-config';
import { NO_CONFIG, VanguardConfigContext } from './vanguard-config-context-value';

/**
 * The DOM switch between the looks (registry `switch`, generated): element, attribute, and `presence` (null = the
 * attribute's value names the preset; a preset name = the attribute's presence selects it, as the design language's
 * `body[data-design-language]` does, any value incl. the legacy empty one), `absent` (the preset of the absent
 * attribute, presence mode) and `values` (preset → attribute value for the overlay presets, e.g. default → default).
 * The token CSS and the provider both read this one value.
 */
export type VanguardPresetSwitch = {
  readonly element: 'html' | 'body';
  readonly attribute: string;
  readonly presence: VanguardPreset | null;
  readonly absent?: VanguardPreset | null;
  readonly values?: Partial<Record<VanguardPreset, string>>;
};
export const VANGUARD_PRESET_ATTRIBUTE = VANGUARD_PRESET_SWITCH.attribute;

export { VanguardConfigContext } from './vanguard-config-context-value';

/**
 * No config anywhere: knobs whose two presets differ follow the DOM switch like `useHasDesignLanguageAttribute`, so an
 * app that only sets the switch (rc-webapp's flag) gets the default look's behaviour. Knobs equal in both presets never
 * subscribe (zero cost). With a config the context decides (the provider drives or follows the switch itself).
 */
const PRESET_NAMES = Object.keys(VANGUARD_PRESETS) as VanguardPreset[];
const SWITCH_PRESETS = Object.fromEntries(
  PRESET_NAMES.map((p) => [p, Object.freeze(resolveVanguardConfig({ preset: p }))]),
) as Record<VanguardPreset, ResolvedVanguardConfig>;
/** Keys whose value differs between any two presets: only those follow the switch without a config. */
const differing = (pick: (p: VanguardPreset) => Record<string, unknown>) =>
  new Set(
    [...new Set(PRESET_NAMES.flatMap((p) => Object.keys(pick(p))))].filter(
      (k) => new Set(PRESET_NAMES.map((p) => JSON.stringify(pick(p)[k]))).size > 1,
    ),
  );
const SWITCHED_BEHAVIOUR = differing((p) => VANGUARD_PRESETS[p].behaviour as Record<string, unknown>);
const SWITCHED_COMPONENTS = differing((p) => VANGUARD_PRESETS[p].components as Record<string, unknown>);
const useSwitchPresetWithoutConfig = (config: ResolvedVanguardConfig, switched: boolean): VanguardPreset | null => {
  const follow = switched && config === NO_CONFIG;
  return useSyncExternalStore(
    follow ? subscribeSwitch : subscribeNothing,
    follow ? readSwitch : readNothing,
    readNothing,
  );
};

/**
 * Component default-prop knobs. Returns `props` itself when nothing applies (no config, no entry for the component,
 * or every knobbed prop passed on the instance); otherwise a copy with only the missing (`undefined`) props filled.
 * A prop passed on the instance always wins. In-code defaults stay in the component as the last resort.
 */
export const useComponentDefaults = <P extends object>(
  name: keyof VanguardComponentDefaults | (string & {}),
  props: P,
): P => {
  const config = useContext(VanguardConfigContext);
  const preset = useSwitchPresetWithoutConfig(config, SWITCHED_COMPONENTS.has(name));
  const defaults = (
    (preset ? SWITCH_PRESETS[preset] : config).components as Record<string, Record<string, unknown> | undefined>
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
export const useVanguardBehaviour = <K extends keyof VanguardBehaviourKnobs>(knob: K): VanguardBehaviourKnobs[K] => {
  const config = useContext(VanguardConfigContext);
  const preset = useSwitchPresetWithoutConfig(config, SWITCHED_BEHAVIOUR.has(knob));
  return (preset ? SWITCH_PRESETS[preset] : config).behaviour[knob];
};

/** The active preset: the config's, else the one the DOM switch selects, else the bundle's. */
export const useVanguardPreset = (): VanguardPreset => useContext(VanguardConfigContext).preset;

const useClientLayoutEffect = typeof document === 'undefined' ? useEffect : useLayoutEffect;
const SWITCH = VANGUARD_PRESET_SWITCH as VanguardPresetSwitch;
/** Presence mode: the preset of the absent attribute. */
const absentPreset = (sw: VanguardPresetSwitch): VanguardPreset => sw.absent ?? 'classic';
/** Presence mode: the overlay preset a value names, or null (any other value = the presence preset). */
const valuePreset = (sw: VanguardPresetSwitch, value: string): VanguardPreset | null =>
  (Object.entries(sw.values ?? {}).find(([, v]) => v === value)?.[0] as VanguardPreset | undefined) ?? null;
/**
 * Presence mode: writes the switch for `preset`. Absent preset: removed. Overlay preset: its value. Presence preset: the
 * legacy empty value, unless a value that already selects it is there (kept, e.g. a host's).
 */
const writePresence = (el: HTMLElement, sw: VanguardPresetSwitch, preset: VanguardPreset) => {
  if (preset === absentPreset(sw)) {
    el.removeAttribute(sw.attribute);
    return;
  }
  const value = sw.values?.[preset];
  if (value !== undefined) {
    el.setAttribute(sw.attribute, value);
    return;
  }
  const current = el.getAttribute(sw.attribute);
  if (current === null || valuePreset(sw, current) !== null) el.setAttribute(sw.attribute, '');
};
const switchElement = (sw: VanguardPresetSwitch): HTMLElement | null =>
  typeof document === 'undefined' ? null : sw.element === 'body' ? document.body : document.documentElement;

/** The preset the DOM switch selects now; null when it selects none (value mode, attribute absent or unknown). */
export const readPresetSwitch = (sw: VanguardPresetSwitch = SWITCH): VanguardPreset | null => {
  const el = switchElement(sw);
  if (!el) return null;
  if (sw.presence) {
    const current = el.getAttribute(sw.attribute);
    return current === null ? absentPreset(sw) : (valuePreset(sw, current) ?? sw.presence);
  }
  const value = el.getAttribute(sw.attribute);
  return value !== null && (PRESET_NAMES as string[]).includes(value) ? (value as VanguardPreset) : null;
};

/** Points the DOM switch at `preset`; returns the undo (restores the previous state if nobody changed it since). */
export const writePresetSwitch = (preset: VanguardPreset, sw: VanguardPresetSwitch = SWITCH): (() => void) => {
  const el = switchElement(sw);
  if (!el) return () => {};
  if (sw.presence) {
    const had = el.getAttribute(sw.attribute);
    writePresence(el, sw, preset);
    const wrote = el.getAttribute(sw.attribute);
    return () => {
      if (el.getAttribute(sw.attribute) === wrote) restoreSwitch(el, sw, had);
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

/** The switch's state as one value (presence mode: present or not; value mode: the attribute value or null). */
const snapshotSwitch = (el: HTMLElement, sw: VanguardPresetSwitch): string | null => el.getAttribute(sw.attribute);
const restoreSwitch = (el: HTMLElement, sw: VanguardPresetSwitch, value: string | null) => {
  if (value === null) el.removeAttribute(sw.attribute);
  else el.setAttribute(sw.attribute, value);
};

/** Drivers per switch, most recent last; the state before the first one, restored when the last one leaves. */
type SwitchShare = {
  stack: { preset: VanguardPreset; owns: boolean }[];
  before: string | null;
  wrote: string | null;
  /** A driver of this share has written the attribute (only then is anything restored). */
  written: boolean;
  /** Someone else wrote the attribute since our last write, even the same value (R1-12 F6). */
  hostWrote: boolean;
  /** The host's value: the attribute as nobody of this share wrote it (null = the host set none). R1-24 F1. */
  hostValue: string | null;
  observer: MutationObserver | null;
};
const drivers = new Map<string, SwitchShare>();

/**
 * Takes a share of the DOM switch for `preset` (R1-10 F1). The switch is one per document: the most recent driver
 * sets it; when a driver leaves, the newest remaining one applies again; when the last leaves, the state before the
 * first comes back, unless someone else (the host) wrote the attribute since our last write. Host writes are seen by
 * a MutationObserver (a same-value write counts); our own writes' records are taken and dropped. Returns the release.
 *
 * Host values win (W3): a driver writes only while the attribute is absent or holds a drivers' own write. A value
 * the host set (rc-webapp's design-language flag) is never removed or overwritten, and nothing is restored over it,
 * unless the driver owns the switch (`owns`, config `ownSwitch: true`); an owner restores the host value on leaving.
 */
export const acquirePresetSwitch = (
  preset: VanguardPreset,
  sw: VanguardPresetSwitch = SWITCH,
  owns = false,
): (() => void) => {
  const el = switchElement(sw);
  if (!el) return () => {};
  const key = `${sw.element}|${sw.attribute}`;
  let entry = drivers.get(key);
  if (!entry) {
    const created: SwitchShare = {
      stack: [],
      before: snapshotSwitch(el, sw),
      wrote: null,
      written: false,
      hostWrote: false,
      hostValue: snapshotSwitch(el, sw),
      observer: null,
    };
    if (typeof MutationObserver !== 'undefined') {
      created.observer = new MutationObserver(() => {
        created.hostWrote = true;
      });
      created.observer.observe(el, { attributes: true, attributeFilter: [sw.attribute] });
    }
    entry = created;
    drivers.set(key, entry);
  }
  const own = entry;
  const hostWrote = () => {
    if (own.observer?.takeRecords().length) own.hostWrote = true;
    return own.hostWrote || snapshotSwitch(el, sw) !== own.wrote;
  };
  const apply = (p: VanguardPreset, claim: boolean) => {
    if (hostWrote()) own.hostValue = snapshotSwitch(el, sw);
    if (!claim && own.hostValue !== null) {
      // the host's value wins over a non-owner (W3): kept, or put back after an owner's write (R1-24 F1)
      if (snapshotSwitch(el, sw) === own.hostValue) return;
      restoreSwitch(el, sw, own.hostValue);
    } else if (sw.presence) writePresence(el, sw, p);
    else el.setAttribute(sw.attribute, p);
    own.observer?.takeRecords();
    own.wrote = snapshotSwitch(el, sw);
    own.written = true;
    own.hostWrote = false;
  };
  const me = { preset, owns };
  own.stack.push(me);
  apply(preset, owns);
  return () => {
    const at = own.stack.indexOf(me);
    if (at < 0) return;
    own.stack.splice(at, 1);
    const host = hostWrote();
    if (own.stack.length > 0) {
      const top = own.stack[own.stack.length - 1];
      if (!host) apply(top.preset, top.owns);
      return;
    }
    own.observer?.disconnect();
    drivers.delete(key);
    if (!host && own.written) restoreSwitch(el, sw, own.before);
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
 * Provider side of the switch. `drive` (the config names a preset): the provider takes a share of the switch while
 * mounted (before paint, `acquirePresetSwitch`) and reports what the switch then says. `follow` (a config without
 * preset): the provider follows the switch as someone else sets it. Neither (no config): the DOM is neither read nor written. Returns the preset in force, or null.
 */
export const useVanguardPresetSwitch = (
  drive: VanguardPreset | undefined,
  follow: boolean,
  owns = false,
): VanguardPreset | null => {
  // the share is taken before paint; until then (first render, server) the driven preset is the answer
  const [owning, setOwning] = useState(false);
  useClientLayoutEffect(() => {
    if (!drive) return undefined;
    const release = acquirePresetSwitch(drive, SWITCH, owns);
    setOwning(true);
    return () => {
      release();
      setOwning(false);
    };
  }, [drive, owns]);
  // a driver reads the attribute back too: whoever wrote last (another driver, the host) is what CSS shows (R1-10 F1)
  const read = follow || drive !== undefined;
  const external = useSyncExternalStore(
    read ? subscribeSwitch : subscribeNothing,
    read ? readSwitch : readNothing,
    readNothing,
  );
  if (drive && !owning) return drive;
  return external ?? drive ?? null;
};
