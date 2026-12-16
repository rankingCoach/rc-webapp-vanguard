// Browser-side measuring loop for the perf scenarios (plan 02 §5). Never shipped, never part of `pnpm test`.
//
// The scenario files are copied by run.mjs into a scratch consumer project where `@rankingcoach/vanguard` is the
// installed archive (control or candidate). They import only public package specifiers. React runs as the production
// build with the profiling renderer (`react-dom/client` is aliased to `react-dom/profiling` by vitest.config.mjs), so
// `<Profiler>` reports `actualDuration` without development-mode overhead.
//
// Every sample is sent to Node through the `perfReport` browser command (one record per metric and run); run.mjs
// computes the statistics. Warm-up samples are reported too, flagged, and left out of the statistics.
import React, { Profiler } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { inject, test } from 'vitest';
import { commands } from 'vitest/browser';
const cmd = commands;
export const settings = () => inject('perf');
/** Resolves after the next frame was produced (rAF runs before paint; the message task runs after it). */
export const afterPaint = () => new Promise((resolve) => requestAnimationFrame(() => {
    const channel = new MessageChannel();
    channel.port1.onmessage = () => resolve();
    channel.port2.postMessage(0);
}));
export const frames = async (n) => {
    for (let i = 0; i < n; i++)
        await afterPaint();
};
/** Polls once per frame until `check` holds; throws after `timeoutMs`. */
export const until = async (check, what, timeoutMs = 10_000) => {
    const start = performance.now();
    while (!check()) {
        if (performance.now() - start > timeoutMs)
            throw new Error(`perf: timed out waiting for ${what}`);
        await new Promise((resolve) => requestAnimationFrame(() => resolve()));
    }
};
/**
 * Starts watching the document; the returned promise resolves with performance.now() at the first DOM mutation after
 * which `check` holds (a MutationObserver callback runs as a microtask right after the mutation, so the stamp is not
 * bound to frames like a rAF poll). Resolves at once when `check` already holds when the first mutation arrives.
 */
export const stampWhen = (check, what, timeoutMs = 10_000) => new Promise((resolve, reject) => {
    const observer = new MutationObserver(() => {
        if (!check())
            return;
        const t = performance.now();
        observer.disconnect();
        clearTimeout(timer);
        resolve(t);
    });
    const timer = setTimeout(() => {
        observer.disconnect();
        reject(new Error(`perf: timed out waiting for ${what}`));
    }, timeoutMs);
    observer.observe(document.body, { childList: true, subtree: true, attributes: false });
});
/** Forces style recalculation and layout of the whole document. */
export const forceLayout = () => document.body.getBoundingClientRect().height + document.documentElement.offsetHeight;
/**
 * CDP Performance.getMetrics, durations in milliseconds (CDP reports seconds). Every field is required: a missing or
 * non-numeric one fails the sample instead of reading as zero cost (review m0-part2a finding 17).
 */
const CDP_FIELDS = ['RecalcStyleDuration', 'LayoutDuration', 'RecalcStyleCount', 'LayoutCount'];
export const cdpMetrics = async () => {
    const m = await cmd.perfMetrics();
    for (const f of CDP_FIELDS) {
        if (typeof m?.[f] !== 'number' || !Number.isFinite(m[f]))
            throw new Error(`perf: CDP Performance.getMetrics has no ${f} (got ${JSON.stringify(m?.[f])})`);
    }
    return {
        recalcStyleMs: m.RecalcStyleDuration * 1000,
        layoutMs: m.LayoutDuration * 1000,
        recalcStyleCount: m.RecalcStyleCount,
        layoutCount: m.LayoutCount,
    };
};
/** Throws unless `actual === expected`: a postcondition of a sample (less work must not look faster). */
export const expectCount = (what, actual, expected) => {
    if (actual !== expected)
        throw new Error(`perf: expected ${expected} ${what}, found ${actual}`);
};
export const expectThat = (what, ok) => {
    if (!ok)
        throw new Error(`perf: postcondition failed: ${what}`);
};
export const gc = () => cmd.perfGc();
/** A React root inside a fresh host element, with a Profiler that sums actualDuration over all commits. */
export class ProfiledRoot {
    host = document.createElement('div');
    root;
    actual = 0;
    commits = 0;
    constructor() {
        this.host.setAttribute('data-perf-host', '');
        document.body.appendChild(this.host);
        this.root = createRoot(this.host);
    }
    reset() {
        this.actual = 0;
        this.commits = 0;
    }
    /** Throws unless the Profiler saw at least one commit with render work since the last reset. */
    requireWork(what) {
        if (this.commits < 1 || !(this.actual > 0))
            throw new Error(`perf: no profiled render work for ${what} (commits ${this.commits}, actualDuration ${this.actual})`);
    }
    onRender = (_id, _phase, actualDuration) => {
        this.actual += actualDuration;
        this.commits += 1;
    };
    renderSync(element) {
        flushSync(() => this.root.render(<Profiler id={'perf'} onRender={this.onRender}>
          {element}
        </Profiler>));
    }
    dispose() {
        flushSync(() => this.root.unmount());
        this.host.remove();
    }
}
/**
 * Mounts `element` into a fresh root and reports:
 *   actualMs  — Profiler actualDuration summed over every commit until two frames after the mount (effects included);
 *   wallMs    — the synchronous render plus a forced style recalculation and layout, wall clock.
 * `ready` (optional) is awaited before the root is read and torn down (e.g. lazy glyphs).
 * `post(host)` (required) asserts what must have been rendered (component count, representative output); with no
 * profiled commit or a failed postcondition the sample throws, so a component that renders less cannot look faster.
 */
export const mountOnce = async (element, ready, post) => {
    if (typeof post !== 'function')
        throw new Error('perf: mountOnce needs a postcondition');
    const r = new ProfiledRoot();
    const t0 = performance.now();
    r.renderSync(element);
    forceLayout();
    const wallMs = performance.now() - t0;
    const extra = ready ? await ready(r.host) : undefined;
    await frames(2);
    r.requireWork('the mount');
    post(r.host);
    const sample = { actualMs: r.actual, wallMs, ...(extra || {}) };
    r.dispose();
    return sample;
};
const report = (scenario, sample, warmup, index) => {
    const s = settings();
    return cmd.perfReport({ scenario, side: s.side, round: s.round, warmup, index, sample });
};
/**
 * Registers one scenario: `warmups` unreported-in-statistics runs, then `runs` measured runs. Before every run the
 * page is garbage-collected (CDP HeapProfiler.collectGarbage) and two frames pass.
 * `setup` runs once before the first run, `teardown` once after the last.
 */
export const scenario = (name, body) => {
    const s = settings();
    const skip = s.only.length > 0 && !s.only.includes(name);
    (skip ? test.skip : test)(name, async () => {
        const ctx = (body.setup ? await body.setup() : undefined);
        try {
            const total = s.warmups + s.runs;
            for (let i = 0; i < total; i++) {
                await gc();
                await frames(2);
                const sample = await body.run(ctx, i);
                await report(name, sample, i < s.warmups, i);
            }
        }
        finally {
            if (body.teardown)
                await body.teardown(ctx);
        }
    });
};
/** Deterministic words for labels and options (no randomness: the same page every run, on both sides). */
export const WORDS = [
    'alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot', 'golf', 'hotel', 'india', 'juliet', 'kilo', 'lima', 'mike',
    'november', 'oscar', 'papa', 'quebec', 'romeo', 'sierra', 'tango', 'uniform', 'victor', 'whiskey', 'xray', 'yankee',
    'zulu',
];
export const label = (i) => `${WORDS[i % WORDS.length]} ${WORDS[(i * 7) % WORDS.length]} ${i}`;
export { React };
