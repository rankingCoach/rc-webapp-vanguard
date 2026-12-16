// Test-only probe for pixel-sweep.mjs: proves the gate is not blind. It wraps another probe (option `base`, a module
// path) and injects ONE extra CSS rule (option `css`) into every captured page. A candidate captured with it must
// fail the comparison with a non-zero pixel count. Never use it for a real side.
//
//   --probe <BL>/tools/pixel-sweep-selftest-probe.mjs --probe-opt base=<BL>/tools/vanguard-pixel-probe.mjs \
//   [--probe-opt "css=#storybook-root { box-shadow: inset 0 0 0 1px rgb(255, 0, 255) }"] [--probe-opt once=1]
//
// once=1 injects the rule only the first time a capture id is captured in this process: it emulates a load-sensitive
// capture, so the --remeasure rule can be tested (the screen flags it, the 1-worker re-measurement does not).
// match=<regex on capture id> limits the injection to those captures.
// Schema 2: control and candidate both run this probe (their recipes must match: same probe file); the control with
// --probe-opt 'match=^$' (injects nothing), the candidate with match=<ids> (and once=1 for the load-sensitive case). The
// control's re-measurement uses the control's own options, so it is never injected.
import path from 'node:path';
import { pathToFileURL } from 'node:url';

// A 4 px magenta square fixed at the top-left corner above everything: visible in every theme. (An inset box-shadow on
// #storybook-root was painted under the preview decorator's opaque var(--fn-bg) wrapper whenever the stock sheet
// defines --fn-bg, so it was invisible in the host setups.)
const DEFAULT_CSS = 'html::after { content: ""; position: fixed; left: 0; top: 0; width: 4px; height: 4px; background: rgb(255, 0, 255); z-index: 2147483647; pointer-events: none }';
let base = {};
const loadBase = async (options) => {
  if (!options.base) return {};
  const mod = await import(pathToFileURL(path.resolve(options.base)).href);
  return { ...mod, ...(mod.default ?? {}) };
};

export async function setup(ctx) {
  base = await loadBase(ctx.options);
  return { baseState: base.setup ? await base.setup(ctx) : undefined };
}
const seen = new Set();
export async function context(ctx) {
  if (base.context) await base.context({ ...ctx, state: ctx.state.baseState });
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
export async function page(ctx) { if (base.page) await base.page({ ...ctx, state: ctx.state.baseState }); }
export async function assert(ctx) {
  const r = base.assert ? await base.assert({ ...ctx, state: ctx.state.baseState }) : { problems: [], identity: {} };
  return r; // identity unchanged on purpose: the injected rule must show up as pixels, not as an identity mismatch
}
export async function teardown(ctx) { if (base.teardown) await base.teardown({ state: ctx.state?.baseState }); }
export const steps = new Proxy({}, { get: (_, name) => base.steps?.[name] && ((ctx) => base.steps[name]({ ...ctx, state: ctx.state.baseState })) });

export default { setup, context, page, assert, teardown, steps };
