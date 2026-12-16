// Test-only probe for pixel-sweep.mjs: proves the gate is not blind. It wraps another probe (option `base`, a module
// path, or `base=none` to wrap nothing) and injects ONE extra CSS rule (option `css`) into every captured page. A
// candidate captured with it must fail the comparison with a non-zero pixel count. Never use it for a real side.
//
//   --probe <BL>/tools/pixel-sweep-selftest-probe.mjs --probe-opt base=<BL>/tools/vanguard-pixel-probe.mjs \
//   [--probe-opt "css=#storybook-root { box-shadow: inset 0 0 0 1px rgb(255, 0, 255) }"] [--probe-opt once=1]
//
// once=1 injects the rule only the first time a capture id is captured by this side: it emulates a load-sensitive
// capture (the screen flags it, the 1-worker re-measurement does not). match=<regex on capture id> limits the injection.
// Control and candidate both run this probe (same file, so their recipes match); the control with --probe-opt
// 'match=^$' (injects nothing), the candidate with match=<ids>. The control's re-measurement uses the control's own
// options, so it is never injected.
//
// Part 2c (finding 15 and the self-test audit): everything per side lives in the state setup returns (two sides in one
// process never share a base or the `once` memory); every hook of the base is forwarded, classifyFailedRequest included;
// a missing base is an error, not an empty pass; inputs() declares the base module (shared) and forwards the base's own
// declaration. match, once and css are the side's own options.
import path from 'node:path';
import { pathToFileURL } from 'node:url';

// A 4 px magenta square fixed at the top-left corner above everything: visible in every theme.
const DEFAULT_CSS = 'html::after { content: ""; position: fixed; left: 0; top: 0; width: 4px; height: 4px; background: rgb(255, 0, 255); z-index: 2147483647; pointer-events: none }';
const loadBase = async (options) => {
  if (!options.base) throw new Error('pixel-sweep-selftest-probe: option base is required (a probe module path, or base=none)');
  if (options.base === 'none') return {};
  const mod = await import(pathToFileURL(path.resolve(options.base)).href);
  return { ...mod, ...(mod.default ?? {}) };
};

export async function inputs({ options, list }) {
  const base = await loadBase(options);
  const own = base.inputs ? await base.inputs({ options, list }) : {};
  const pre = (o) => Object.fromEntries(Object.entries(o ?? {}).map(([k, v]) => [`base:${k}`, v]));
  return {
    shared: { ...(options.base === 'none' ? {} : { 'base-module': path.resolve(options.base) }), ...pre(own.shared) },
    own: pre(own.own),
    sharedOptions: own.sharedOptions ?? [],
  };
}
export async function setup(ctx) {
  const base = await loadBase(ctx.options);
  return { base, seen: new Set(), baseState: base.setup ? await base.setup(ctx) : undefined };
}
const fwd = (ctx) => ({ ...ctx, state: ctx.state.baseState });
export async function context(ctx) {
  const { base, seen } = ctx.state;
  if (base.context) await base.context(fwd(ctx));
  const id = ctx.capture.id;
  if (ctx.options.match && !new RegExp(ctx.options.match).test(id)) return;
  if (ctx.options.once && seen.has(id)) return;
  seen.add(id);
  await ctx.context.addInitScript((css) => {
    const add = () => {
      if (!document.head || document.getElementById('__pixel_sweep_selftest')) return;
      const s = document.createElement('style'); s.id = '__pixel_sweep_selftest'; s.textContent = css; document.head.append(s);
    };
    document.addEventListener('readystatechange', add); document.addEventListener('DOMContentLoaded', add);
  }, ctx.options.css ?? DEFAULT_CSS);
}
export async function page(ctx) { if (ctx.state.base.page) await ctx.state.base.page(fwd(ctx)); }
export async function assert(ctx) {
  // identity unchanged on purpose: the injected rule must show up as pixels, not as an identity mismatch
  return ctx.state.base.assert ? ctx.state.base.assert(fwd(ctx)) : { problems: [], identity: {} };
}
// classifyFailedRequest receives no state (its signature is (info)), so it is forwarded through the module loaded for
// the same base path; a base without it classifies nothing.
const classifiers = new Map();
export async function classifyFailedRequest(info) {
  const fns = [...classifiers.values()];
  if (fns.length > 1) throw new Error('pixel-sweep-selftest-probe: two bases with classifiers in one process');
  return fns[0] ? fns[0](info) : null;
}
const registerClassifier = (base, key) => { if (base.classifyFailedRequest) classifiers.set(key, base.classifyFailedRequest); };
export async function teardown(ctx) { if (ctx.state?.base?.teardown) await ctx.state.base.teardown({ state: ctx.state.baseState }); }
export const steps = new Proxy({}, { get: (_, name) => (ctx) => { const fn = ctx.state.base.steps?.[name]; if (typeof fn !== 'function') throw new Error(`base probe has no step ${String(name)}`); return fn(fwd(ctx)); } });

// setup registers the base's classifier for this process
const setupInner = setup;
export default {
  inputs,
  setup: async (ctx) => { const s = await setupInner(ctx); registerClassifier(s.base, path.resolve(ctx.options.base)); return s; },
  context, page, assert, classifyFailedRequest, teardown, steps,
};
