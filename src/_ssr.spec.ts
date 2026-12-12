/**
 * Server rendering (review row 17): every exported component of src/index.ts and src/index-wordpress.ts is rendered
 * with react-dom/server renderToString in plain Node.
 *
 * Environment: a node test environment (vitest environment pragma) is not possible in the spec project: its setup file
 * (src/test-utils/vitest.setup.tsx) imports the store, and src/stores/window.store.ts:2 reads `window` at module scope,
 * so the file fails before any test. This spec therefore runs in the jsdom project and spawns
 * src/test-utils/ssr/ssr-runner.mjs in a separate plain-Node process: no jsdom, no setup file, no `window`.
 *
 * Classes per export (see the runner): a renders; b throws while its module is imported; c throws at render; d renders
 * but the HTML changes with only the clock and Math.random moved (hydration would differ).
 *
 * Ratchet: every b/c/d export is listed in KNOWN_FAILING with its error and source line. Fixing one turns its entry
 * red until the entry is removed; a new failure, or an entry that changes its error, fails too. The table only shrinks.
 */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import counts from '../scripts/entry-counts.json' with { type: 'json' };
import { notComponents, ssrCases, ssrSlots } from './test-utils/ssr/ssr-cases';

type SsrClass = 'a' | 'b' | 'c' | 'd' | 'not-component' | 'no-case';
type Row = {
  name: string;
  from: string | null;
  class: SsrClass;
  error?: string;
  at?: string | null;
  via?: string | null;
  slots?: string[];
  html?: string;
  diff?: { server: string; shifted: string };
};

const ENTRIES = { index: 'src/index.ts', wp: 'src/index-wordpress.ts' } as const;
/** Distinct value-export names across both entries: every one is a component with a case or a listed non-component. */
// Root export names; the count lives in scripts/entry-counts.json (5.0: + config engine, environment, ambient activity)
const EXPORT_NAMES = counts.rootExportNames;
type EntryKey = keyof typeof ENTRIES;

/**
 * Known server-render failures, grouped by cause. `exports` are `<entry>:<export>` (entry: index | wp).
 * `at` is where it throws (b, c: matched exactly); for d, the root-cause line (not matched: d has no stack).
 */
type KnownFailure = { class: 'b' | 'c' | 'd'; error: string; at: string; reason: string; exports: string[] };
const KNOWN_FAILING: KnownFailure[] = [
  {
    class: 'c',
    error: 'require is not defined',
    at: 'src/core/SvgImage/SvgImage.tsx:9',
    reason:
      '`require()` in the render body; also throws in browsers (dist/index-SvgImage.js keeps the bare require), pre-existing since 3.0.0, no consumer; owner follow-up',
    exports: ['index:SvgImage'],
  },
  {
    class: 'b',
    error: 'document is not defined',
    at: 'node_modules/lottie-web/build/player/lottie_light.js:30',
    reason: 'third-party: lottie-web reads document at import (Lottie, AIAssistant)',
    exports: ['index:LottieAnimationLoader', 'index:LottieBase', 'index:AIAssistant', 'wp:LottieAnimationLoader'],
  },
  {
    class: 'b',
    error: 'window is not defined',
    at: 'node_modules/apexcharts/dist/apexcharts.common.js:6',
    reason: 'third-party: apexcharts reads window at import (Charts)',
    exports: [
      'index:AreaChart',
      'index:BarChart',
      'index:BigLegend',
      'index:BigLegendItem',
      'index:ChartsPlaceholder',
      'index:ChartTabs',
      'index:DonutChartDirectories',
      'index:DonutChartStatistics',
      'index:DonutChart',
      'index:HSBChart',
      'index:LineChartBase',
    ],
  },
  {
    class: 'b',
    error:
      "[vite] Named export 'AutoFocusPlugin' not found. The requested module '@lexical/react/LexicalAutoFocusPlugin' is a Commo",
    at: 'src/core/RichTextEditor/RichTextEditor.tsx:4',
    reason:
      'harness-limited: lexical 0.12 CJS NODE_ENV wrapper has no named exports for Node ESM; the library build bundles lexical (lexicalProductionVariant)',
    exports: ['index:RichTextEditor'],
  },
  {
    class: 'c',
    error: 'google is not defined',
    at: 'src/core/GoogleMaps/GoogleMapsMarker/GoogleMapsMarker.tsx:59',
    reason: 'render reads the Maps JS API global (`new google.maps.Size`), which only the browser loads',
    exports: ['index:GoogleMapsMarker'],
  },
  {
    class: 'c',
    error: 'Invariant failed: useGoogleMap needs a GoogleMap available up in the tree',
    at: 'node_modules/tiny-invariant/dist/esm/tiny-invariant.js:12',
    reason: 'useGoogleMap() needs a GoogleMap parent, which needs the loaded Maps JS API (browser only)',
    exports: ['index:GoogleMapsAdvancedMarker'],
  },
  {
    class: 'c',
    error: 'Invalid tag: ',
    at: 'node_modules/react-dom/cjs/react-dom-server-legacy.node.development.js:1579',
    reason:
      "src/core/Notification/QuoteContainer/QuoteContainer.tsx:24 renders `<SvgIcon />` while useDynamicImport still returns ''; pre-existing, owner follow-up",
    exports: ['index:NotificationReview'],
  },
  {
    class: 'd',
    error: '',
    at: 'node_modules/react-date-range/dist/defaultRanges.js:42',
    reason:
      "third-party: the default static ranges are built from `new Date()` once at import, the selection at render (src/core/DateRange/DateRange.tsx:53); on another day than the import, 'Today' loses rdrStaticRangeSelected",
    exports: ['index:DateRangeModal'],
  },
];

const root = path.resolve(__dirname, '..');
const runServerRender = (): Record<string, Row[]> =>
  JSON.parse(
    execFileSync(process.execPath, ['src/test-utils/ssr/ssr-runner.mjs', ...Object.values(ENTRIES)], {
      cwd: root,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      timeout: 300_000,
      env: { ...process.env, SSR_PEEK: '' },
    }),
  );

const out = runServerRender();
const rows = (Object.keys(ENTRIES) as EntryKey[]).flatMap((entry) =>
  out[ENTRIES[entry]].map((row) => ({ ...row, key: `${entry}:${row.name}` })),
);
const knownFor = (key: string) => KNOWN_FAILING.filter((k) => k.exports.includes(key));

describe('server rendering (renderToString in plain Node)', () => {
  it('classifies every value export: a component with a case, or a listed non-component', () => {
    expect(rows.filter((r) => r.class === 'no-case').map((r) => r.key)).toEqual([]);
    // `export * from './styles'` must stay empty: a name it added would bypass the classification.
    const stars = rows.filter((r) => r.name.startsWith('* from '));
    expect(stars.map((r) => [r.key, (r as Row & { keys?: string[] }).keys])).toEqual(stars.map((r) => [r.key, []]));
    const exported = new Set(rows.filter((r) => !r.name.startsWith('* from ')).map((r) => r.name));
    expect(exported.size).toBe(EXPORT_NAMES);
    expect(Object.keys(ssrCases).length + Object.keys(notComponents).length).toBe(EXPORT_NAMES);
    expect(
      Object.keys(ssrCases).filter((name) => !exported.has(name)),
      'stale cases',
    ).toEqual([]);
    expect(
      Object.keys(notComponents).filter((name) => !exported.has(name)),
      'stale non-components',
    ).toEqual([]);
  });

  it('keeps every b/c/d export in KNOWN_FAILING with the same error, and nothing else there', () => {
    const problems: string[] = [];
    for (const r of rows) {
      const known = knownFor(r.key);
      if (r.class === 'b' || r.class === 'c' || r.class === 'd') {
        const match = known.find(
          (k) =>
            k.class === r.class && (r.class === 'd' || ((r.error ?? '').includes(k.error) && k.at === (r.at ?? ''))),
        );
        if (!match) problems.push(`${r.key}: new ${r.class} — ${r.error ?? JSON.stringify(r.diff)} @ ${r.at}`);
      } else if (known.length) {
        problems.push(`${r.key}: now ${r.class}, remove it from KNOWN_FAILING`);
      }
    }
    for (const k of KNOWN_FAILING) {
      for (const key of k.exports) {
        if (!rows.some((r) => r.key === key)) problems.push(`${key}: listed but not exported`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('renders the legacy slash and the configured chevron in Breadcrumbs', () => {
    const row = rows.find((row) => row.key === 'index:Breadcrumbs');
    expect(row?.class).toBe('a');
    const container = document.createElement('div');
    container.innerHTML = row?.html ?? '';
    const classic = container.querySelector('[aria-label="Classic breadcrumb"] [data-slot="breadcrumbs-separator"]');
    const branded = container.querySelector('[aria-label="Default breadcrumb"] [data-slot="breadcrumbs-separator"]');
    expect(classic).toHaveTextContent('/');
    expect(classic?.querySelector('svg')).toBeNull();
    expect(branded).toHaveAttribute('data-vg-breadcrumb-separator', 'chevron');
    expect(branded).toHaveAttribute('aria-hidden', 'true');
    const glyph = branded?.querySelector('svg');
    expect(glyph).toHaveAttribute('focusable', 'false');
    expect(glyph).toHaveAttribute('width', '14');
  });

  it.each(['index', 'wp'])('renders the readonly textarea in the %s entry', (entry) => {
    const row = rows.find((row) => row.key === `${entry}:Textarea`);
    expect(row?.class).toBe('a');
    const container = document.createElement('div');
    container.innerHTML = row?.html ?? '';
    const textarea = container.querySelector('#readonly-ssr-textarea');
    expect(textarea?.tagName).toBe('TEXTAREA');
    expect(textarea).toHaveAttribute('readonly');
    expect(textarea).toHaveValue('Notes from the server');
  });

  it('renders open DropdownMenu shells in both classic and configured default', () => {
    const row = rows.find((row) => row.key === 'index:DropdownMenu');
    expect(row?.class).toBe('a');
    const container = document.createElement('div');
    container.innerHTML = row?.html ?? '';
    for (const label of ['Classic dropdown', 'Configured dropdown']) {
      expect(container.querySelector(`[aria-label="${label}"] [data-slot="dropdown-menu"]`)).toHaveAttribute('data-open');
    }
    expect(container.querySelector('[data-slot="popper"]')).toBeNull();
  });

  it('renders each (a) component with its root data-slot in the server HTML', () => {
    const problems: string[] = [];
    for (const r of rows.filter((x) => x.class === 'a' || x.class === 'd')) {
      const slot = ssrSlots[r.name];
      if (slot && !(r.slots ?? []).includes(slot)) problems.push(`${r.key}: no data-slot="${slot}"`);
      if (!slot && (r.slots ?? []).length)
        problems.push(`${r.key}: renders data-slot(s) ${r.slots?.join(', ')}; pin its slot`);
    }
    expect(problems).toEqual([]);
  });
});
