// Test-only probe for pixel-sweep.mjs: proves the gate is not blind. It wraps another probe (option `base`, a module
// path) and injects ONE extra CSS rule (option `css`) into every captured page. A candidate captured with it must
// fail the comparison with a non-zero pixel count. Never use it for a real side.
//
//   --probe <BL>/tools/pixel-sweep-selftest-probe.mjs --probe-opt base=<BL>/tools/vanguard-pixel-probe.mjs \
//   [--probe-opt "css=#storybook-root { box-shadow: inset 0 0 0 1px rgb(255, 0, 255) }"]
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const DEFAULT_CSS = '#storybook-root, main, body > div:first-child { box-shadow: inset 0 0 0 1px rgb(255, 0, 255) !important }';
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
export async function context(ctx) {
  if (base.context) await base.context({ ...ctx, state: ctx.state.baseState });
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
