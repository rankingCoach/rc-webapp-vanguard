/**
 * Server-render runner for src/_ssr.spec.ts (review row 17). Runs in plain Node: no jsdom, no vitest setup file, so
 * `window`/`document` are really absent, as on a server. The spec spawns it and asserts its JSON.
 *
 * Usage: node src/test-utils/ssr/ssr-runner.mjs src/index.ts src/index-wordpress.ts
 *
 * Per entry, every value export (`export { … } from '…'`, `export const`, `export * as`) is classified:
 * - not-component: listed in ssr-cases.tsx `notComponents` (hooks, helpers, enums, constants, services, classes);
 * - no-case: neither a case nor a not-component (the spec fails: a new export needs a case);
 * - b: its module throws while it is imported on the server (window/document/navigator at module scope);
 * - c: imported, but renderToString of its case throws;
 * - d: renders, but the HTML changes when only the clock and Math.random change (hydration would differ);
 * - a: renders, the same HTML both times.
 *
 * Module loading mirrors the library build where it matters for the server:
 * - CSS: the build extracts it into vanguard.css, so the JS never imports a stylesheet; CSS imports load as an
 *   empty class map here.
 * - Dependencies the build bundles and that ship an ES build resolve through Vite (BUNDLED_ESM), as Rollup would,
 *   instead of Node's CommonJS named-export detection.
 * Everything else (React, other dependencies) loads through Node.
 *
 * Diagnostics only (never used by the spec): SSR_PEEK='[["<file suffix>", "<from>", "<to>"], …]' patches source text
 * in memory, to see what a proposed fix would expose next.
 */
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const r = (p) => path.resolve(root, p);
const { createServer } = await import(r('node_modules/vite/dist/node/index.js'));

/** Bundled by the library build and shipping an ES module build: resolve them like Rollup does. */
const BUNDLED_ESM = ['@googlemaps/js-api-loader', '@nozbe/microfuzz', 'react-inlinesvg'];
const alias = {
  '@common': r('src/common'),
  '@services': r('src/services'),
  '@stores': r('src/stores'),
  '@redux-stores': r('src/stores'),
  '@helpers': r('src/helpers'),
  '@vanguard': r('src/core'),
  '@config': r('config'),
  '@custom-hooks': r('src/custom-hooks'),
  '@styles': r('src/styles'),
  '@test-utils': r('src/test-utils'),
  '@globalStyles.module.scss': r('src/styles/general.module.scss'),
  '@globalStyles': r('src/styles/general.module.tsx'),
};
const CSS = /\.(s?css|sass|less)(\?.*)?$/;
const peek = process.env.SSR_PEEK ? JSON.parse(process.env.SSR_PEEK) : [];

const server = await createServer({
  root,
  configFile: false,
  logLevel: 'silent',
  appType: 'custom',
  server: { middlewareMode: true, hmr: false, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true, include: [] },
  ssr: { noExternal: BUNDLED_ESM, optimizeDeps: { include: BUNDLED_ESM, noDiscovery: true } },
  resolve: { alias },
  esbuild: { jsx: 'automatic' },
  plugins: [
    {
      name: 'ssr-peek',
      enforce: 'pre',
      transform(code, id) {
        let out = code;
        for (const [file, from, to] of peek) {
          if (!id.endsWith(file)) continue;
          if (!out.includes(from)) throw new Error(`SSR_PEEK: "${from}" not found in ${file}`);
          out = out.replace(from, to);
        }
        return out === code ? undefined : out;
      },
    },
    {
      name: 'ssr-css-as-class-map',
      enforce: 'pre',
      resolveId(id) {
        if (CSS.test(id)) return `\0ssr-css:${id.replace(/\W/g, '_')}.js`;
      },
      load(id) {
        if (id.startsWith('\0ssr-css:')) return 'export default new Proxy({}, { get: (_, k) => (typeof k === "string" ? k : undefined) });';
      },
    },
  ],
});

const { renderToString } = await import(r('node_modules/react-dom/server.node.js'));
const React = (await import(r('node_modules/react/index.js'))).default;
const { ssrCases, notComponents } = await server.ssrLoadModule(r('src/test-utils/ssr/ssr-cases.tsx'));

const firstLine = (e) => String(e?.message ?? e).split('\n')[0].slice(0, 200);
/** First source frame (where it threw) and the outermost source frame (the module-scope caller). */
const frames = (e) => {
  try {
    server.ssrFixStacktrace(e);
  } catch {}
  const all = String(e?.stack ?? '')
    .split('\n')
    .map((l) => l.match(/(\/[^\s()]+?\.(?:tsx?|mjs|cjs|js)):(\d+):\d+/))
    .filter(Boolean)
    .map((m) => `${path.relative(root, m[1])}:${m[2]}`)
    .filter((f) => !f.startsWith('node_modules/vite/') && !f.startsWith('src/test-utils/ssr/'));
  const src = all.filter((f) => f.startsWith('src/'));
  return { at: all[0] ?? null, via: src.length ? src[src.length - 1] : null };
};

/** Value exports of an entry, with the module each comes from. */
const valueExports = (entry) => {
  const text = fs.readFileSync(r(entry), 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  const out = [];
  for (const m of text.matchAll(/export\s+(type\s+)?\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]/g)) {
    if (m[1]) continue;
    for (const part of m[2].split(',')) {
      const spec = part.trim();
      if (!spec || spec.startsWith('type ')) continue;
      const [orig, as] = spec.split(/\s+as\s+/);
      out.push({ name: (as ?? orig).trim(), orig: orig.trim(), from: m[3] });
    }
  }
  for (const m of text.matchAll(/export\s+\*\s+as\s+(\w+)\s+from\s*['"]([^'"]+)['"]/g)) out.push({ name: m[1], orig: '*', from: m[2] });
  for (const m of text.matchAll(/export\s+\*\s+from\s*['"]([^'"]+)['"]/g)) out.push({ name: `* from ${m[1]}`, orig: '**', from: m[1] });
  for (const m of text.matchAll(/^export\s+(?:const|let|function|class)\s+(\w+)/gm)) out.push({ name: m[1], orig: m[1], from: null });
  return out;
};

const RealDate = Date;
const realRandom = Math.random;
/** Render with the clock moved by 3d 7h 13m 17s and a different Math.random sequence. */
const withShiftedClock = (fn) => {
  const shift = ((3 * 24 + 7) * 60 + 13) * 60_000 + 17_000;
  class ShiftedDate extends RealDate {
    constructor(...args) {
      if (args.length === 0) super(RealDate.now() + shift);
      else super(...args);
    }
    static now() {
      return RealDate.now() + shift;
    }
  }
  let seed = 12345;
  globalThis.Date = ShiftedDate;
  Math.random = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  try {
    return fn();
  } finally {
    globalThis.Date = RealDate;
    Math.random = realRandom;
  }
};

const firstDiff = (a, b) => {
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return { server: a.slice(Math.max(0, i - 40), i + 60), shifted: b.slice(Math.max(0, i - 40), i + 60) };
};

const result = {};
const modules = new Map();
const load = async (entry, from) => {
  const abs = path.resolve(path.dirname(r(entry)), from);
  if (!modules.has(abs)) {
    try {
      modules.set(abs, { mod: await server.ssrLoadModule(abs) });
    } catch (e) {
      modules.set(abs, { error: firstLine(e), ...frames(e) });
    }
  }
  return modules.get(abs);
};

const consoleError = console.error;
const consoleWarn = console.warn;
for (const entry of process.argv.slice(2)) {
  const rows = [];
  const exportsOf = {};
  for (const x of valueExports(entry)) {
    if (x.from === null || x.orig === '**') continue;
    const loaded = await load(entry, x.from);
    if (loaded.mod) exportsOf[x.name] = x.orig === '*' ? loaded.mod : loaded.mod[x.orig];
  }
  for (const x of valueExports(entry)) {
    const row = { name: x.name, from: x.from };
    rows.push(row);
    if (x.name in notComponents) {
      row.class = 'not-component';
      row.kind = notComponents[x.name];
      continue;
    }
    if (x.orig === '**') {
      const loaded = await load(entry, x.from);
      row.class = 'not-component';
      row.kind = 'star-export';
      row.keys = loaded.mod ? Object.keys(loaded.mod) : null;
      continue;
    }
    const kase = ssrCases[x.name];
    if (!kase) {
      row.class = 'no-case';
      continue;
    }
    if (x.from === null) {
      row.class = 'no-case';
      continue;
    }
    const loaded = await load(entry, x.from);
    if (loaded.error) {
      Object.assign(row, { class: 'b', error: loaded.error, at: loaded.at, via: loaded.via });
      continue;
    }
    const Component = loaded.mod[x.orig];
    const logs = [];
    console.error = (...a) => logs.push(a.map(String).join(' ').split('\n')[0].slice(0, 160));
    console.warn = console.error;
    try {
      const html = renderToString(kase.el(Component, exportsOf));
      const shifted = withShiftedClock(() => renderToString(kase.el(Component, exportsOf)));
      row.html = html.length > 4000 ? `${html.slice(0, 4000)}…` : html;
      row.slots = [...new Set([...html.matchAll(/data-slot="([^"]+)"/g)].map((m) => m[1]))];
      if (html === shifted) row.class = 'a';
      else Object.assign(row, { class: 'd', diff: firstDiff(html, shifted) });
    } catch (e) {
      Object.assign(row, { class: 'c', error: firstLine(e), ...frames(e) });
    } finally {
      console.error = consoleError;
      console.warn = consoleWarn;
    }
    if (logs.length) row.logs = [...new Set(logs)].slice(0, 5);
  }
  result[entry] = rows;
}
result.cases = Object.keys(ssrCases);
result.notComponents = Object.keys(notComponents);
await server.close();
// Exit only after the pipe has taken the whole JSON (an immediate exit truncates it at the pipe buffer).
process.stdout.write(JSON.stringify(result), () => process.exit(0));
