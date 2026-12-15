// Browser-side measuring loop for the perf scenarios (plan 02 §5). Never shipped, never part of `pnpm test`.
//
// The scenario files are copied by run.mjs into a scratch consumer project where `@rankingcoach/vanguard` is the
// installed archive (control or candidate). They import only public package specifiers. React runs as the production
// build with the profiling renderer (`react-dom/client` is aliased to `react-dom/profiling` by vitest.config.ts), so
// `<Profiler>` reports `actualDuration` without development-mode overhead.
//
// Every sample is sent to Node through the `perfReport` browser command (one record per metric and run); run.mjs
// computes the statistics. Warm-up samples are reported too, flagged, and left out of the statistics.
import React, { Profiler, type ReactElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import { inject, test } from 'vitest';
import { commands } from 'vitest/browser';

type PerfCommands = {
  perfReport: (record: unknown) => Promise<void>;
  perfMetrics: () => Promise<Record<string, number>>;
  perfGc: () => Promise<void>;
};
const cmd = commands as unknown as PerfCommands;

export type Sample = Record<string, number>;
export type PerfSettings = { warmups: number; runs: number; side: string; round: number; only: string[] };

export const settings = (): PerfSettings => inject('perf' as never) as unknown as PerfSettings;

/** Resolves after the next frame was produced (rAF runs before paint; the message task runs after it). */
export const afterPaint = () =>
  new Promise<void>((resolve) =>
    requestAnimationFrame(() => {
      const channel = new MessageChannel();
      channel.port1.onmessage = () => resolve();
      channel.port2.postMessage(0);
    }),
  );

export const frames = async (n: number) => {
  for (let i = 0; i < n; i++) await afterPaint();
};

/** Polls once per frame until `check` holds; throws after `timeoutMs`. */
export const until = async (check: () => boolean, what: string, timeoutMs = 10_000) => {
  const start = performance.now();
  while (!check()) {
    if (performance.now() - start > timeoutMs) throw new Error(`perf: timed out waiting for ${what}`);
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  }
};

/**
 * Starts watching the document; the returned promise resolves with performance.now() at the first DOM mutation after
 * which `check` holds (a MutationObserver callback runs as a microtask right after the mutation, so the stamp is not
 * bound to frames like a rAF poll). Resolves at once when `check` already holds when the first mutation arrives.
 */
export const stampWhen = (check: () => boolean, what: string, timeoutMs = 10_000) =>
  new Promise<number>((resolve, reject) => {
    const observer = new MutationObserver(() => {
      if (!check()) return;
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

/** CDP Performance.getMetrics, durations in milliseconds (CDP reports seconds). */
export const cdpMetrics = async () => {
  const m = await cmd.perfMetrics();
  return {
    recalcStyleMs: (m.RecalcStyleDuration ?? 0) * 1000,
    layoutMs: (m.LayoutDuration ?? 0) * 1000,
    recalcStyleCount: m.RecalcStyleCount ?? 0,
    layoutCount: m.LayoutCount ?? 0,
  };
};

export const gc = () => cmd.perfGc();

/** A React root inside a fresh host element, with a Profiler that sums actualDuration over all commits. */
export class ProfiledRoot {
  host = document.createElement('div');
  root: Root;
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
  private onRender = (_id: string, _phase: string, actualDuration: number) => {
    this.actual += actualDuration;
    this.commits += 1;
  };
  renderSync(element: ReactElement) {
    flushSync(() =>
      this.root.render(
        <Profiler id={'perf'} onRender={this.onRender}>
          {element}
        </Profiler>,
      ),
    );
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
 */
export const mountOnce = async (element: ReactElement, ready?: (host: HTMLElement) => Promise<Sample | void>) => {
  const r = new ProfiledRoot();
  const t0 = performance.now();
  r.renderSync(element);
  forceLayout();
  const wallMs = performance.now() - t0;
  const extra = ready ? await ready(r.host) : undefined;
  await frames(2);
  const sample: Sample = { actualMs: r.actual, wallMs, ...(extra || {}) };
  r.dispose();
  return sample;
};

const report = (scenario: string, sample: Sample, warmup: boolean, index: number) => {
  const s = settings();
  return cmd.perfReport({ scenario, side: s.side, round: s.round, warmup, index, sample });
};

/**
 * Registers one scenario: `warmups` unreported-in-statistics runs, then `runs` measured runs. Before every run the
 * page is garbage-collected (CDP HeapProfiler.collectGarbage) and two frames pass.
 * `setup` runs once before the first run, `teardown` once after the last.
 */
export const scenario = <C,>(
  name: string,
  body: { setup?: () => Promise<C>; run: (ctx: C, index: number) => Promise<Sample>; teardown?: (ctx: C) => Promise<void> },
) => {
  const s = settings();
  const skip = s.only.length > 0 && !s.only.includes(name);
  (skip ? test.skip : test)(name, async () => {
    const ctx = (body.setup ? await body.setup() : undefined) as C;
    try {
      const total = s.warmups + s.runs;
      for (let i = 0; i < total; i++) {
        await gc();
        await frames(2);
        const sample = await body.run(ctx, i);
        await report(name, sample, i < s.warmups, i);
      }
    } finally {
      if (body.teardown) await body.teardown(ctx);
    }
  });
};

/** Deterministic words for labels and options (no randomness: the same page every run, on both sides). */
export const WORDS = [
  'alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot', 'golf', 'hotel', 'india', 'juliet', 'kilo', 'lima', 'mike',
  'november', 'oscar', 'papa', 'quebec', 'romeo', 'sierra', 'tango', 'uniform', 'victor', 'whiskey', 'xray', 'yankee',
  'zulu',
];
export const label = (i: number) => `${WORDS[i % WORDS.length]} ${WORDS[(i * 7) % WORDS.length]} ${i}`;

export { React };
