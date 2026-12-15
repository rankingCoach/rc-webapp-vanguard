// Vitest browser setup of the run-time benchmarks (plan 02 §5). Not part of the repository's vitest.config.ts and not
// part of `pnpm test`: run.mjs starts it, once per archive and round, with the environment below.
//
//   VG_PERF_PROJECT   the scratch consumer project (archive installed in its node_modules, scenarios copied to
//                     <project>/scenarios). Vite's root: every import, `@rankingcoach/vanguard/*` and React included,
//                     resolves from that project, as in a consumer.
//   VG_PERF_SAMPLES   NDJSON file the browser appends one record per scenario run to (command perfReport).
//   VG_PERF_SETTINGS  JSON { warmups, runs, side, round, only[] } handed to the scenarios through `provide`.
//   VG_PERF_ENTRY     optional specifier template for other entries (from M1, e.g. `@rankingcoach/vanguard/lean/{name}`):
//                     every `@rankingcoach/vanguard/<Name>` import of a scenario is rewritten to it. The stylesheet
//                     import is never rewritten.
//
// React runs as its production build with the profiling renderer: NODE_ENV is "production" for the pre-bundled
// dependencies, JSX compiles to the production runtime, and `react-dom/client` resolves to `react-dom/profiling`.
import { appendFileSync } from 'node:fs';
import path from 'node:path';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';
const project = process.env.VG_PERF_PROJECT;
const samples = process.env.VG_PERF_SAMPLES;
if (!project || !samples)
    throw new Error('perf: VG_PERF_PROJECT and VG_PERF_SAMPLES are set by run.mjs');
const settings = JSON.parse(process.env.VG_PERF_SETTINGS || '{}');
const entry = process.env.VG_PERF_ENTRY || '';
const PKG = '@rankingcoach/vanguard';
// The public subpaths the scenarios import; pre-bundled up front so no dependency is discovered mid-run (a discovery
// reloads the browser runner).
const SUBPATHS = ['Button', 'CheckBox', 'DataTable', 'Icon', 'Input', 'Modal', 'Select', 'Switch', 'Text'];
const specifier = (name) => (entry ? entry.replace('{name}', name) : `${PKG}/${name}`);
const sessions = new WeakMap();
const cdp = (ctx) => {
    const page = ctx.page;
    let s = sessions.get(page);
    if (!s) {
        s = (async () => {
            const session = await ctx.context.newCDPSession(page);
            await session.send('Performance.enable', { timeDomain: 'threadTicks' });
            return session;
        })();
        sessions.set(page, s);
    }
    return s;
};
const prod = JSON.stringify('production');
export default defineConfig({
    root: project,
    cacheDir: path.join(project, '.vite'),
    configFile: false,
    logLevel: 'warn',
    clearScreen: false,
    esbuild: { jsx: 'automatic', jsxDev: false },
    resolve: {
        dedupe: ['react', 'react-dom'],
        alias: [
            { find: /^react-dom\/client$/, replacement: 'react-dom/profiling' },
            ...(entry
                ? [{ find: new RegExp(`^${PKG.replace('/', '\\/')}\\/(${SUBPATHS.join('|')})$`), replacement: specifier('$1') }]
                : []),
        ],
    },
    optimizeDeps: {
        include: ['react', 'react-dom', 'react-dom/profiling', 'react/jsx-runtime', ...SUBPATHS.map(specifier)],
        esbuildOptions: { define: { 'process.env.NODE_ENV': prod } },
    },
    test: {
        name: 'perf',
        include: ['scenarios/*.perf.jsx'],
        setupFiles: ['scenarios/setup.mjs'],
        fileParallelism: false,
        isolate: true,
        testTimeout: 30 * 60_000,
        hookTimeout: 120_000,
        retry: 0,
        provide: { perf: settings },
        browser: {
            enabled: true,
            headless: true,
            screenshotFailures: false,
            viewport: { width: 1280, height: 800 },
            provider: playwright({ launchOptions: { args: ['--disable-renderer-backgrounding', '--disable-background-timer-throttling'] } }),
            instances: [{ browser: 'chromium' }],
            commands: {
                perfReport: async (_ctx, record) => {
                    appendFileSync(samples, `${JSON.stringify(record)}\n`);
                },
                perfMetrics: async (ctx) => {
                    const { metrics } = await (await cdp(ctx)).send('Performance.getMetrics');
                    return Object.fromEntries(metrics.map((m) => [m.name, m.value]));
                },
                perfGc: async (ctx) => {
                    await (await cdp(ctx)).send('HeapProfiler.collectGarbage');
                },
            },
        },
    },
});
