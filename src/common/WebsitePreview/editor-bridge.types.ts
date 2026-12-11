// Typed contract between three parties:
//   1. the React app  (use-editor-bridge.ts, parent side)
//   2. the injected bridge bundle (src/editor-bridge/, runs inside the studio site)
//   3. the generator's studio build (which loads the bundle via <script src>)
//
// This file is the single source of truth for the wire format. It is imported by
// both the parent hook and the bridge bundle, so it must stay **dependency-free**
// (types + a couple of constants only — no React, no DOM helpers).

/** Discriminator stamped on every message so neither side reacts to foreign postMessages. */
export const BRIDGE_SOURCE = 'rc-website-editor' as const;

/**
 * Origin-relative path of the bridge bundle, served from the embedding app's own origin. Single
 * source of truth: the parent sends this to the bootstrap snippet in its `loader:config` ack, so
 * the snippet stays a pure transport and never needs re-pasting if the bundle ever moves.
 */
export const EDITOR_BRIDGE_PATH = '/react/build-editor-bridge/editor-bridge.js' as const;

/**
 * Edit  = capture-phase selection, the site's own interactivity is suppressed.
 * Browse = the site behaves normally; internal links navigate (reported as page:navigate).
 */
export type EditorMode = 'edit' | 'browse';

export interface BridgeEnvelope<T extends string, P> {
  source: typeof BRIDGE_SOURCE;
  type: T;
  payload: P;
}

/**
 * Selection metadata read off the clicked element. The bridge stays dumb: it ships
 * whatever `data-*` the generator wrote (in `data`) and only normalizes the handful of
 * attributes the UI keys on. New backend meta needs zero bridge/protocol changes.
 */
export interface ElementMeta {
  /**
   * Whether the matched unit is a slot (smallest editable unit: text/image/button) or a block (a
   * section). A block is the nearest Layer-2 dispatcher wrapper `[data-rc-section]` or — for chrome
   * (header/footer/nav) — the bare Layer-3 root `[data-block-id]` section.
   */
  kind: 'slot' | 'block';
  /** Lowercased HTML tag of the matched element (e.g. `h1`, `a`, `section`). */
  tag: string;
  /** CSS classes on the matched element. The generated sites are Tailwind, so this is the styling context an AI edit must respect. Empty when the element has no `class`. */
  classes: string[];
  /**
   * Canonical per-page block instance from the Layer-2 wrapper's `data-rc-instance-id` (e.g.
   * `home__hero__1`) — identifies WHICH instance to edit. Absent on chrome blocks (no wrapper).
   */
  instanceId?: string;
  /** The block's own/template id from the Layer-3 root section's `data-block-id` (e.g. `hero-section-00`). */
  blockId: string;
  /** From `[data-slot-id]` (the dotted `{region}.{block}.{slot}` path) when a slot was hit. */
  slotId?: string;
  /** The slot's declared edit type from `data-rc-edit-type` (`text` | `image` | `button` | …). Slots only. */
  editType?: string;
  /** The block's family (e.g. `navbar`, `hero`) — drives the human-readable chip. From `data-rc-family`, falling back to legacy `data-family`. */
  family?: string;
  /** The block's variant key from the Layer-2 wrapper's `data-rc-variant` (e.g. `hero-section-00`). */
  variant?: string;
  /** From `[data-rc-region]` (legacy `[data-region]`, e.g. `shared.header`) — present on chrome blocks. */
  region?: string;
  /** True when the Layer-3 section is editable (`data-rc-editable-section` present). Block context. */
  editableSection?: boolean;
  /** True for a required slot (`data-rc-required` present — slots surfaced in the sidecar). Slots only. */
  required?: boolean;
  /** For a button slot paired with a link, the partner slot's id from `data-rc-link-slot-id`. Slots only. */
  linkSlotId?: string;
  /**
   * Operations permitted on the selected unit, parsed from `data-rc-allowed-ops`. For a slot it's
   * the slot's own ops; for a block it's the Layer-2 wrapper's. Empty when none are declared.
   */
  allowedOps: string[];
  /** True when the matched element renders editable text. Driven by `editType` when present, else a direct-text-node heuristic. */
  isText: boolean;
  /** Trimmed visible text of the element when it directly renders copy (incl. button labels). Omitted otherwise. */
  text?: string;
  /** True when the matched element is (or wraps) an `<img>`. Driven by `editType` when present, else DOM presence. */
  isImage: boolean;
  /** The image's `alt` text when `isImage`. Omitted when there's no image (or it has no alt). */
  alt?: string;
  /**
   * The resolved image's current `src` when `isImage` — read off the slot's own `<img>` (the element
   * itself or its descendant). The parent can't read the cross-origin `contentDocument`, so this is
   * the only way it learns the image's `oldValue` for a manual image swap. Omitted when there's no image.
   */
  imageSrc?: string;
  /** Every `data-*` on the matched element, forward-compat for meta we don't model yet. */
  data: Record<string, string>;
  /**
   * Every non-`data-*`, non-`class` attribute on the matched element (`href`, `src`, `alt`, `aria-*`,
   * `role`, `id`, …). `href` is the link/nav target and the fallback join key the parent uses for
   * slot-less chrome links (nav labels that carry no `data-slot-id`); `src` is the image source.
   */
  attributes: Record<string, string>;
}

/** Element box in iframe-viewport coordinates (NOT parent coordinates — see §6 of the plan). */
export interface ElementRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface ElementSelection {
  meta: ElementMeta;
  rect: ElementRect;
}

// ── loader handshake (bootstrap snippet ↔ parent) ──────────────────────────────
// A separate, earlier handshake than the bridge's own `ready`/`init`. The studio's bootstrap
// snippet pings us; we ack with `loader:config`. The snippet loads the bundle from the ack's
// `event.origin` — i.e. from us, the embedder, which the browser guarantees is the true sender —
// joined to the `path` we send in the payload. Origin comes from the browser, path from us, and
// there is no in-snippet domain check: WHICH apps may embed the studio page is gated upstream by
// its `frame-ancestors` response header, so by the time a parent can postMessage to us it is
// already a trusted first-party origin.
export type LoaderReadyMessage = BridgeEnvelope<'loader:ready', null>;
export type LoaderConfigMessage = BridgeEnvelope<'loader:config', { path: string }>;

// ── bridge → parent ──────────────────────────────────────────────────────────
export type ReadyMessage = BridgeEnvelope<'ready', { page: string }>;
export type SelectMessage = BridgeEnvelope<'element:select', ElementSelection>;
export type DeselectMessage = BridgeEnvelope<'element:deselect', null>;
export type NavigateMessage = BridgeEnvelope<'page:navigate', { href: string }>;
// The selected element's live rect (iframe-viewport coordinates), streamed whenever it moves or resizes
// (scroll, layout shift, typing during an inline edit). Lets a parent-side overlay — e.g. the actions
// bar — track the selection ring, which the bridge otherwise draws locally without telling the parent.
export type ElementRectMessage = BridgeEnvelope<'element:rect', { rect: ElementRect }>;

// ── inline text editing (bridge → parent) ─────────────────────────────────────
// The studio site is cross-origin in production, so the parent can never read `contentDocument`.
// These carry the two facts only the bridge can see: the text as it was before the first keystroke
// (the authoritative `oldValue`), and the text after every keystroke (so the parent always holds the
// current value and Save needs no round trip).
export type InlineEditStartedMessage = BridgeEnvelope<'inline-edit:started', { oldValue: string }>;
export type InlineEditChangeMessage = BridgeEnvelope<'inline-edit:change', { text: string }>;
// Bridge-initiated end (the user pressed Escape inside the iframe). The bridge has already restored the
// original text; the parent just drops its editing state. The selection itself stays.
export type InlineEditEndedMessage = BridgeEnvelope<'inline-edit:ended', { reason: 'escape' }>;

// Hover has no parent-bound message on purpose: the bridge draws the hover ring locally
// inside the iframe, so the parent never needs per-hover state. Only selections cross over.
export type BridgeToParentMessage =
  | LoaderReadyMessage
  | ReadyMessage
  | SelectMessage
  | DeselectMessage
  | NavigateMessage
  | ElementRectMessage
  | InlineEditStartedMessage
  | InlineEditChangeMessage
  | InlineEditEndedMessage;

// ── parent → bridge ──────────────────────────────────────────────────────────
export type InitMessage = BridgeEnvelope<'init', { parentOrigin: string; mode: EditorMode }>;
export type SelectionClearMessage = BridgeEnvelope<'selection:clear', null>;
export type ModeSetMessage = BridgeEnvelope<'mode:set', { mode: EditorMode }>;
// The pointer left the iframe (back into the surrounding app). The bridge can't detect this itself —
// mouse-boundary events toward a sibling browsing context are sampled and routinely dropped — so the
// parent, which reliably regains the pointer, tells the bridge to drop its now-stale hover ring.
export type HoverClearMessage = BridgeEnvelope<'hover:clear', null>;
// ── inline text editing (parent → bridge) ─────────────────────────────────────
// Make the current text selection editable in place. Ignored unless a text selection exists.
export type InlineEditStartMessage = BridgeEnvelope<'inline-edit:start', null>;
// End editing. `keepText: true` (Save) leaves the typed text in the DOM; `false` (Cancel) restores the
// text captured at `inline-edit:started`.
export type InlineEditStopMessage = BridgeEnvelope<'inline-edit:stop', { keepText: boolean }>;
// ── manual image edit (parent → bridge) ───────────────────────────────────────
/**
 * Replace the current image selection's `<img>` source (+ optional alt). Ignored unless an image
 * selection exists. The bridge applies it in the cross-origin DOM (the only code that can) and re-posts
 * `element:select` with fresh meta, so the parent's `meta.imageSrc` reflects the new src — the same
 * keep-meta-fresh move `inline-edit:stop` makes. No dedicated bridge→parent ack is needed.
 */
export type ImageSetMessage = BridgeEnvelope<'image:set', { src: string; alt?: string }>;

export type ParentToBridgeMessage =
  | LoaderConfigMessage
  | InitMessage
  | SelectionClearMessage
  | ModeSetMessage
  | HoverClearMessage
  | InlineEditStartMessage
  | InlineEditStopMessage
  | ImageSetMessage;

/** Narrow an arbitrary `MessageEvent.data` to one of our envelopes (shape check). */
export const isBridgeEnvelope = (data: unknown): data is BridgeEnvelope<string, unknown> => {
  if (typeof data !== 'object' || data === null) return false;
  const envelope = data as Partial<BridgeEnvelope<string, unknown>>;
  return envelope.source === BRIDGE_SOURCE && typeof envelope.type === 'string';
};
