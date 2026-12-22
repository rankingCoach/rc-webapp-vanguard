/**
 * Facts a host needs that come from the built package, for the skill and the pages (A1e §1, §3, §4a):
 *
 *   serverRenderFacts(distDir)  scripts/ssr-probe.mjs (lane P1's) run in a child process (the probe is async and leaves
 *                               handles; the generator is synchronous): the counts, and the component entries that
 *                               fail `renderToString` but render in a DOM ("server only").
 *   channelTokens(css)          custom properties the flat sheet declares only under the colour-scheme attribute
 *                               (`:root[data-color-scheme=dark]`, `=system` in a media query): channel triplets
 *                               (`*-rgb`), which `light-dark()` cannot hold, so `color-scheme` on a wrapper does not
 *                               switch them.
 *   moduleFacts(pkg)            how the entries resolve: which have only an `import` target, and the package `type`.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));

/**
 * Probe facts → { forwarders, components, failures, serverOnly: [{ forwarder, export, name, error }] }. Throws when a
 * failed render has no DOM control to read.
 */
export const summariseServerRender = (probe) => {
  let forwarders = 0;
  let components = 0;
  let failures = 0;
  let importFailures = 0;
  const serverOnly = [];
  for (const [forwarder, entry] of Object.entries(probe.forwarders)) {
    forwarders += 1;
    if (entry.import !== 'yes') importFailures += 1;
    for (const [exportName, fact] of Object.entries(entry.exports)) {
      if (fact.kind !== 'component') continue;
      components += 1;
      if (fact.render === 'yes' || fact.render === undefined) continue;
      failures += 1;
      // The probe's DOM control tells a server-only failure from the others; where it did not run (jsdom is not
      // installed) "no server-only component" is not a fact, and the skill would state it.
      if (fact.dom === undefined)
        throw new Error(`${forwarder}#${exportName} fails on the server and has no DOM control (is jsdom, a dev dependency, installed?): the components that fail only on a server cannot be told from the others`);
      if (fact.dom === 'yes')
        serverOnly.push({ forwarder, export: exportName, name: exportName === 'default' ? path.basename(forwarder) : exportName, error: String(fact.render).split('\n')[0] });
    }
  }
  serverOnly.sort((a, b) => `${a.forwarder}#${a.export}`.localeCompare(`${b.forwarder}#${b.export}`, 'en'));
  return { forwarders, importFailures, components, failures, serverOnly };
};

/** Runs the probe on a built dist; throws with the probe's output when it fails (no section from missing facts). */
export const serverRenderFacts = (distDir) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vg-ssr-'));
  const json = path.join(tmp, 'ssr.json');
  try {
    execFileSync(process.execPath, [path.join(HERE, 'ssr-probe.mjs'), '--dist', distDir, '--json', json], { stdio: ['ignore', 'ignore', 'pipe'], maxBuffer: 64 * 1024 * 1024 });
    return summariseServerRender(JSON.parse(fs.readFileSync(json, 'utf8')));
  } catch (e) {
    throw new Error(`[agent-host-facts] the server-render probe failed: ${String(e.stderr?.length ? e.stderr : e.message).trim().split('\n').slice(-3).join(' ')}`);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
};

/** Custom properties declared only in rules gated by `[<attribute>=…]` on the root: sorted names. */
export const channelTokens = (css, attribute = 'data-color-scheme') => {
  const gated = new Set();
  const elsewhere = new Set();
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const names = [...m[2].matchAll(/(--[\w-]+)\s*:/g)].map((d) => d[1]);
    const target = new RegExp(`(?::root|html)\\[${attribute}=`).test(m[1]) && !/:where\(/.test(m[1]) ? gated : elsewhere;
    for (const n of names) target.add(n);
  }
  // Declared under the attribute; elsewhere only as the light value (body[data-design-language] …).
  return [...gated].sort((a, b) => a.localeCompare(b, 'en'));
};

/**
 * How the entries resolve: `importOnly` (entries with an `import` target and neither `require` nor `default`, the
 * stylesheets left out), `withRequire` (the keys that have a `require` target) and the package `type`.
 */
export const moduleFacts = (pkg) => {
  const importOnly = [];
  const withRequire = [];
  for (const [key, v] of Object.entries(pkg.exports ?? {})) {
    if (!v || typeof v !== 'object' || key.endsWith('.css')) continue;
    if (v.require) withRequire.push(key);
    else if (v.import && !v.default) importOnly.push(key);
  }
  return { importOnly, withRequire, type: pkg.type ?? null };
};

/** The shipped declaration of the validators' messages (not a public export; the file ships under dist/types). */
export const VALIDATION_ERRORS_DTS = 'dist/types/helpers/validators/valid-input/validate-input-errors.d.ts';

/**
 * The messages the built-in validators show (enum `ErrorsKeys` of VALIDATION_ERRORS_DTS): [{ member, key, english?,
 * isKey }]. `isKey`: the value is a translation key (no whitespace, e.g. `validation_required`), which a host must map
 * to text; the other values are English sentences shown as they are unless the host maps them too. `english`: the
 * declaration's own comment after the member (`// -> This field is required`), when it has one. Empty without the file.
 */
export const validationMessageKeys = (root) => {
  const file = path.join(root, VALIDATION_ERRORS_DTS);
  if (!fs.existsSync(file)) return [];
  const text = fs.readFileSync(file, 'utf8');
  const body = text.match(/enum ErrorsKeys \{([\s\S]*?)\n\}/)?.[1] ?? '';
  const out = [];
  for (const line of body.split('\n')) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*"((?:[^"\\]|\\.)*)",?\s*(?:\/\/\s*->\s*(.*))?$/);
    if (!m) continue;
    const key = JSON.parse(`"${m[2]}"`);
    const english = m[3]?.trim();
    out.push({ member: m[1], key, isKey: !/\s/.test(key), ...(english ? { english } : {}) });
  }
  return out;
};
