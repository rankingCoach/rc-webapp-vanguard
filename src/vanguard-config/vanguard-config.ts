/**
 * `.vanguard` project config (5.0): the typed part a consumer writes in `.vanguard/vanguard.config.ts` and passes to
 * `VanguardThemeProvider config={…}`. Pure module (no React, no DOM): it is the `@rankingcoach/vanguard/config` entry.
 * Token knobs live in plain CSS (`.vanguard/tokens.css`, `@layer vanguard.config`); see docs/config.md.
 */
import {
  VANGUARD_PRESET_SWITCH,
  VANGUARD_PRESETS,
  type VanguardBehaviourKnobs,
  type VanguardComponentDefaults,
} from './knobs.generated';

export type { VanguardBehaviourKnobs, VanguardComponentDefaults, VanguardKnobId } from './knobs.generated';
export { VANGUARD_TOKEN_KNOBS } from './knobs.generated';

/**
 * Master knob. `classic`: the Vanguard 4 look and behaviour. `designLanguage`: the team design language (4.x/5.0 beta
 * default). `default`: the 5.0 default look, shadcn-like (design-language structure + the shadcn overlay values).
 */
export type VanguardPreset = keyof typeof VANGUARD_PRESETS;

export interface VanguardProjectConfig {
  /** Every knob at once; single knobs below override it. Omitted: the bundle's default (see `defaultPreset`). */
  preset?: VanguardPreset;
  /** Default props per component. A prop passed on the instance always wins. */
  components?: VanguardComponentDefaults;
  /** Behaviour flags with no prop of their own. */
  behaviour?: Partial<VanguardBehaviourKnobs>;
  /**
   * The provider owns the DOM switch (`body[data-design-language]`): it writes `preset` even over a value the host set
   * (e.g. rc-webapp's design-language flag) and restores that value on unmount. Default false: a host-set value wins,
   * the provider never removes or overwrites it, and the context reports the look the host selected.
   */
  ownSwitch?: boolean;
}

/** Identity with types: lets `.vanguard/vanguard.config.ts` be checked against the knobs of the installed version. */
export const defineVanguardConfig = (config: VanguardProjectConfig): VanguardProjectConfig => config;

export interface ResolvedVanguardConfig {
  preset: VanguardPreset;
  components: VanguardComponentDefaults;
  behaviour: VanguardBehaviourKnobs;
}

/**
 * Preset when neither a config nor the DOM switch names one, so it agrees with the token CSS. Presence switch (the
 * design language): the absent attribute's preset, classic. Value switch: classic in the WordPress bundle (D7.3),
 * default elsewhere.
 */
export const defaultPreset = (): VanguardPreset => {
  const sw = VANGUARD_PRESET_SWITCH as { presence: VanguardPreset | null; absent?: VanguardPreset | null };
  if (sw.presence) return sw.absent ?? 'classic';
  return (import.meta.env.WORDPRESS_BUILD as boolean) ? 'classic' : 'default';
};

const mergeComponents = (base: VanguardComponentDefaults, over: VanguardComponentDefaults | undefined) => {
  if (!over) return base;
  const out: Record<string, object> = { ...base };
  for (const [name, defaults] of Object.entries(over)) {
    if (defaults) out[name] = { ...(out[name] ?? {}), ...defaults };
  }
  return out as VanguardComponentDefaults;
};

/** preset ⊕ single knobs. Single knobs win over the preset. */
export const resolveVanguardConfig = (config?: VanguardProjectConfig): ResolvedVanguardConfig => {
  const preset = config?.preset ?? defaultPreset();
  const base = VANGUARD_PRESETS[preset];
  return {
    preset,
    components: mergeComponents(base.components as VanguardComponentDefaults, config?.components),
    behaviour: { ...base.behaviour, ...config?.behaviour },
  };
};
