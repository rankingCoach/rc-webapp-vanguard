#!/usr/bin/env node
/**
 * What renders on a server (fast track F1; review R-F1 finding 4). A client component of a React Server Components host
 * (Next.js App Router) is still rendered on the server for the first HTML, in Node, without a DOM. For every export of
 * every dist/subpaths forwarder this probe records, in one Node process without a DOM:
 *   import   the forwarder can be imported (module scope does not read `window`/`document`/…);
 *   render   (components only) `renderToString` of the component with the smallest props that satisfy its required
 *            props, inside the provider the skill documents (`VanguardThemeProvider` with `defineVanguardConfig({
 *            preset: 'default' })`).
 * Kinds come from the shipped declarations (build-subpaths.mjs `classifyForwarders`); the required props too
 * (`typescript5`). Hooks get only `import`. A compound object (`Tooltip`) is rendered through its `Root` part.
 *
 *   ssrProbe({ distDir }) → Promise<{ format: 1, forwarders: { [name]: { import: 'yes' | <error>,
 *     exports: { [export]: { kind: 'component' | 'hook', render?: 'yes' | <error>, at?: <dist file:line>,
 *       dom?: 'yes' | <error> } } } } }>   (`dom`: the control in a DOM, only where `render` failed; see domControl)
 * Sorted, no absolute paths, no timestamps. An error is its first line with the dist path made relative.
 *
 * Usage: node scripts/ssr-probe.mjs [--dist <dir>] [--json <file>]   prints the facts as JSON (or writes --json).
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { classifyForwarders, forwarderNames } from './build-subpaths.mjs';

/** The smallest value of a declared type: a plain descriptor, turned into a runtime value by `valueOf`. */
const describeType = (ts, checker, type, depth = 0) => {
  const text = checker.typeToString(type);
  if (type.isUnion()) {
    const parts = type.types.filter((t) => !(t.flags & (ts.TypeFlags.Undefined | ts.TypeFlags.Null)));
    const array = parts.find((t) => checker.isArrayType?.(t) || /\[\]$/.test(checker.typeToString(t)));
    if (array) return { value: [] };
    const literal = parts.find((t) => t.isStringLiteral() || t.isNumberLiteral());
    if (literal) return { value: literal.value };
    if (parts.some((t) => t.flags & ts.TypeFlags.BooleanLiteral)) return { value: false };
    return parts.length ? describeType(ts, checker, parts[0], depth) : { value: undefined };
  }
  if (type.isStringLiteral() || type.isNumberLiteral()) return { value: type.value };
  if (type.flags & (ts.TypeFlags.String | ts.TypeFlags.TemplateLiteral)) return { value: 'x' };
  if (type.flags & ts.TypeFlags.Number) return { value: 1 };
  if (type.flags & (ts.TypeFlags.Boolean | ts.TypeFlags.BooleanLiteral)) return { value: false };
  if (checker.isArrayType?.(type) || checker.isTupleType?.(type) || /\[\]$|^readonly .*\[\]$|^(Readonly)?Array</.test(text)) return { value: [] };
  // a DOM node (an anchor, a container) is null on the server, as a caller passes it before mounting
  if (/lib\.dom\.d\.ts$/.test(type.symbol?.declarations?.[0]?.getSourceFile().fileName ?? '')) return { value: null };
  if (/^(ReactNode|ReactElement|JSX\.Element|Element|ReactChild)\b/.test(text) || /ReactElement</.test(text)) return { element: true };
  if (type.getCallSignatures().length) return { fn: true };
  if (text === 'Date') return { date: true };
  if (/^(RefObject|MutableRefObject|Ref)</.test(text)) return { value: { current: null } };
  // an intersection (`A & B`, the props of many components) has the properties of its members
  if (type.flags & (ts.TypeFlags.Object | ts.TypeFlags.Intersection) && depth < 2) {
    const fields = {};
    for (const prop of type.getProperties()) {
      if (prop.flags & ts.SymbolFlags.Optional) continue;
      const declaration = prop.valueDeclaration ?? prop.declarations?.[0];
      if (!declaration) continue;
      fields[prop.name] = describeType(ts, checker, checker.getTypeOfSymbolAtLocation(prop, declaration), depth + 1);
    }
    return { fields };
  }
  return { value: undefined };
};

/** Required props of every component export, from the forwarders' declarations: Map<forwarder, Map<export, fields>>. */
const requiredProps = (root, subpaths, names, kinds) => {
  const ts = createRequire(path.join(root, 'package.json'))('typescript5');
  const files = names.map((name) => path.join(subpaths, `${name}.d.ts`));
  const program = ts.createProgram(files, {
    noEmit: true, skipLibCheck: true, strict: true, jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler, target: ts.ScriptTarget.ES2022, types: [],
  });
  const checker = program.getTypeChecker();
  const propsOf = (type) => {
    const signature = type.getCallSignatures()[0] ?? type.getConstructSignatures()[0];
    const param = signature?.parameters[0];
    if (!param) return {};
    const declaration = param.valueDeclaration ?? param.declarations?.[0];
    return describeType(ts, checker, checker.getTypeOfSymbolAtLocation(param, declaration)).fields ?? {};
  };
  const result = new Map();
  names.forEach((name, i) => {
    const source = program.getSourceFile(files[i]);
    const module = source && checker.getSymbolAtLocation(source);
    const byExport = new Map();
    for (const exported of module ? checker.getExportsOfModule(module) : []) {
      if (kinds.get(name)?.get(exported.name) !== 'component') continue;
      const symbol = exported.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(exported) : exported;
      const declaration = symbol.valueDeclaration ?? symbol.declarations?.[0];
      if (!declaration) continue;
      const type = checker.getTypeOfSymbolAtLocation(symbol, declaration);
      if (type.getCallSignatures().length || type.getConstructSignatures().length) byExport.set(exported.name, { props: propsOf(type) });
      else {
        const rootPart = type.getProperty('Root');
        const partType = rootPart && checker.getTypeOfSymbolAtLocation(rootPart, declaration);
        byExport.set(exported.name, { part: 'Root', props: partType ? propsOf(partType) : {} });
      }
    }
    result.set(name, byExport);
  });
  return result;
};

const valueOf = (React, d) => {
  if (!d) return undefined;
  if (d.element) return React.createElement('span', null, 'x');
  if (d.fn) return () => undefined;
  if (d.date) return new Date(0);
  if (d.fields) return Object.fromEntries(Object.entries(d.fields).map(([k, v]) => [k, valueOf(React, v)]));
  return d.value;
};

/** First line of an error, with absolute paths made relative to the package root. */
const messageOf = (error, root) => {
  const line = String(error?.message ?? error).split('\n')[0];
  return `${error?.name ?? 'Error'}: ${line}`.split(root + path.sep).join('').split(pathToFileURL(root).href + '/').join('');
};
/** The first stack frame inside the dist folder, `dist/<file>:<line>`. */
const frameOf = (error, root, distDir) => {
  for (const raw of String(error?.stack ?? '').split('\n')) {
    const m = raw.match(/(?:file:\/\/)?(\/[^\s():]+):(\d+):\d+/);
    if (m && m[1].startsWith(distDir + path.sep)) return `${path.relative(root, m[1]).split(path.sep).join('/')}:${m[2]}`;
  }
  return undefined;
};

/**
 * Control for the exports that fail on the server: the same element, rendered in a DOM (jsdom, a dev dependency) with
 * react-dom/client. `dom: 'yes'` means the failure is the server's (a browser global, a portal); an error there too
 * means the probe's minimal props or a missing parent (data, context), not the server. Where jsdom is not installed
 * the control cannot run and the failed exports get no `dom`: a reader that needs it must say so (see
 * scripts/agent-host-facts.mjs), never read "no server-only failure" from it. Runs after every server render, because
 * it installs the DOM globals; it takes them out again, so a later probe in the same process has no DOM either.
 */
/**
 * React leaves work on its scheduler after a commit (the pass over passive effects, which reads `window` when it
 * runs). Resolves once that queue is empty: an idle task runs after everything queued before it.
 */
const reactIdle = (requireFromRoot) =>
  new Promise((resolve) => {
    try {
      // the scheduler react-dom itself loads, not another copy
      const scheduler = createRequire(requireFromRoot.resolve('react-dom/client'))('scheduler');
      scheduler.unstable_scheduleCallback(scheduler.unstable_IdlePriority, () => resolve());
    } catch {
      setImmediate(resolve);
    }
  });

const domControl = async ({ requireFromRoot, React, failed, root }) => {
  if (!failed.length) return;
  let JSDOM;
  try {
    ({ JSDOM } = requireFromRoot('jsdom'));
  } catch {
    return;
  }
  const { window } = new JSDOM('<!doctype html><html><body data-design-language="default"></body></html>', { pretendToBeVisual: true, url: 'http://localhost/' });
  const before = [];
  const setGlobal = (key, value) => {
    before.push([key, Object.getOwnPropertyDescriptor(globalThis, key)]);
    Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  };
  try {
    for (const key of ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'getComputedStyle', 'requestAnimationFrame',
      'cancelAnimationFrame', 'MutationObserver', 'localStorage', 'sessionStorage', 'matchMedia', 'CustomEvent', 'Event']) {
      if (key in window && !(key in globalThis && key === 'navigator')) {
        setGlobal(key, typeof window[key] === 'function' && /^[a-z]/.test(key) ? window[key].bind(window) : window[key]);
      }
    }
    window.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
    if (globalThis.matchMedia == null) setGlobal('matchMedia', window.matchMedia);
    setGlobal('IS_REACT_ACT_ENVIRONMENT', false);
    // jsdom has no layout observers; a browser has
    class NoObserver { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } }
    if (globalThis.ResizeObserver == null) setGlobal('ResizeObserver', NoObserver);
    if (globalThis.IntersectionObserver == null) setGlobal('IntersectionObserver', NoObserver);
    const { createRoot } = requireFromRoot('react-dom/client');
    const { flushSync } = requireFromRoot('react-dom');
    for (const { fact, element } of failed) {
      const container = window.document.createElement('div');
      window.document.body.appendChild(container);
      let caught = null;
      const reactRoot = createRoot(container, { onUncaughtError: (error) => (caught ??= error), onRecoverableError: () => {} });
      try {
        flushSync(() => reactRoot.render(element()));
      } catch (error) {
        caught ??= error;
      }
      fact.dom = caught ? messageOf(caught, root) : 'yes';
      try {
        flushSync(() => reactRoot.unmount());
      } catch {
        // unmount errors do not change the fact
      }
      container.remove();
    }
  } finally {
    // React's queued work still needs the DOM globals: let it finish before they go
    await reactIdle(requireFromRoot);
    // as it was before: what the control added goes, what it replaced comes back
    for (const [key, descriptor] of before.reverse()) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
    window.close();
  }
};

export const ssrProbe = async ({ distDir }) => {
  distDir = path.resolve(distDir);
  const root = path.dirname(distDir);
  const subpaths = path.join(distDir, 'subpaths');
  const names = forwarderNames(subpaths);
  const kinds = classifyForwarders(root, subpaths, names);
  const props = requiredProps(root, subpaths, names, kinds);
  const requireFromRoot = createRequire(path.join(root, 'package.json'));
  const React = requireFromRoot('react');
  const { renderToString } = requireFromRoot('react-dom/server');

  const quiet = ['error', 'warn', 'log', 'info', 'debug'].map((k) => [k, console[k]]);
  for (const [k] of quiet) console[k] = () => {};
  const forwarders = {};
  const failed = [];
  try {
    const load = async (name) => import(pathToFileURL(path.join(subpaths, `${name}.js`)).href);
    let wrap = (element) => element;
    try {
      const { VanguardThemeProvider } = await load('VanguardThemeProvider');
      const { defineVanguardConfig } = await load('config');
      const config = defineVanguardConfig({ preset: 'default' });
      wrap = (element) => React.createElement(VanguardThemeProvider, { config }, element);
    } catch {
      // without the provider every render below says so in its own error
    }
    for (const name of names) {
      const entry = { import: 'yes', exports: {} };
      let mod = null;
      try {
        mod = await load(name);
      } catch (error) {
        entry.import = messageOf(error, root);
        const at = frameOf(error, root, distDir);
        if (at) entry.at = at;
      }
      for (const [exportName, kind] of [...(kinds.get(name) ?? new Map())].sort(([a], [b]) => (a < b ? -1 : 1))) {
        if (kind !== 'component' && kind !== 'hook') continue;
        const fact = { kind };
        if (kind === 'component' && mod) {
          const spec = props.get(name)?.get(exportName) ?? { props: {} };
          let component = mod[exportName];
          if (spec.part) component = component?.[spec.part];
          const element = () => wrap(React.createElement(component, valueOf(React, { fields: spec.props })));
          try {
            renderToString(element());
            fact.render = 'yes';
          } catch (error) {
            fact.render = messageOf(error, root);
            const at = frameOf(error, root, distDir);
            if (at) fact.at = at;
            failed.push({ fact, element });
          }
        }
        entry.exports[exportName] = fact;
      }
      forwarders[name] = entry;
    }
    await domControl({ requireFromRoot, React, failed, root });
  } finally {
    for (const [k, fn] of quiet) console[k] = fn;
  }
  return { format: 1, forwarders };
};

/** Entries that fail: `{ '<forwarder>': '<import error>', '<forwarder>#<export>': '<render error>' }`, sorted. */
export const ssrFailures = (facts) => {
  const out = {};
  for (const [name, entry] of Object.entries(facts.forwarders)) {
    if (entry.import !== 'yes') out[name] = entry.import;
    for (const [exportName, fact] of Object.entries(entry.exports)) {
      if (fact.render && fact.render !== 'yes') out[`${name}#${exportName}`] = fact.render;
    }
  }
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => (a < b ? -1 : 1)));
};

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const args = process.argv.slice(2);
  if (args.includes('--help')) {
    console.log('Usage: node scripts/ssr-probe.mjs [--dist <dir>] [--json <file>]');
    process.exit(0);
  }
  const option = (flag) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : undefined);
  const distDir = option('--dist') ?? path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
  const facts = await ssrProbe({ distDir });
  const json = `${JSON.stringify(facts, null, 2)}\n`;
  // dist modules may leave timers or handles behind: the facts are complete, end the process. On stdout only once
  // the text has been handed over: a pipe takes it in pieces, and exiting at once would cut it short.
  if (option('--json')) {
    fs.writeFileSync(option('--json'), json);
    process.exit(0);
  } else process.stdout.write(json, () => process.exit(0));
}
