// The import-cost cases, shared by treeshake-probe.mjs (esbuild) and vite-probe/ (Vite) so both report the same
// cases under the same names. Add a case here, never in one probe only.
//
// Two kinds (plan 02 §2, review m0-part1 finding 15):
//   fixed  the groups recorded since 00-baseline §2 (named imports of 11 components, the five-component form, a common
//          component, the root barrel twice). Their names never change.
//   tier   one case per folder of the primitives and core tiers of src/tiers.json that has a public subpath in the
//          package's real `exports`, imported through that subpath as a namespace (`import * as V from
//          '@rankingcoach/vanguard/<subpath>'`), so every export of the folder is kept. A folder `core/<Name>` is the
//          subpath `./<Name>`, a folder `common/<Name>` is `./common/<Name>` (scripts/build-subpaths.mjs,
//          scripts/common-subpaths.mjs). A folder without a subpath is listed in the inventory, not measured.
// The tier manifest is the one of the repository these tools live in (it is not shipped): control and candidate are
// measured with the same list as long as the tools are the same (the manifest is part of the tool fingerprint).
// From M1 the lean paths are added here as a third kind.
// @fingerprint-input ../../../src/tiers.json
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const PKG = '@rankingcoach/vanguard';
export const TIERS_FILE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../src/tiers.json');
export const CASE_TIERS = ['primitives', 'core'];

// Kept external by both probes: React is the host's, imask is a peer dependency.
export const external = ['react', 'react-dom', 'react/*', 'react-dom/*', 'imask', 'react-imask'];

// [subpath ('' = the root), exported name]
const named = {
  'Text': [['Text', 'Text']],
  'Icon': [['Icon', 'Icon']],
  'Button': [['Button', 'Button']],
  'Input': [['Input', 'Input']],
  'CheckBox': [['CheckBox', 'CheckBox']],
  'Switch': [['Switch', 'Switch']],
  'Select': [['Select', 'Select']],
  'Tooltip': [['Tooltip', 'Tooltip']],
  'Modal': [['Modal', 'Modal']],
  'DataTable': [['DataTable', 'DataTable']],
  'DatePicker': [['DatePicker', 'DatePicker']],
  'form5 (Button+Input+Select+CheckBox+Switch)': [['Button', 'Button'], ['Input', 'Input'], ['Select', 'Select'], ['CheckBox', 'CheckBox'], ['Switch', 'Switch']],
  'SurfaceCard (common)': [['common/SurfaceCard', 'SurfaceCard']],
  'root barrel: {Button}': [['', 'Button']],
};

/** The fixed groups, in reporting order. */
export const fixedCases = [
  ...Object.entries(named).map(([name, imports]) => ({
    name,
    kind: 'fixed',
    source: imports.map(([sub, exported], i) => `import { ${exported} as X${i} } from ${JSON.stringify(sub ? `${PKG}/${sub}` : PKG)};`).join('\n')
      + `\nconsole.log(${imports.map((_, i) => `X${i}`).join(', ')});\n`,
  })),
  { name: 'root barrel: everything', kind: 'fixed', source: `import * as V from ${JSON.stringify(PKG)};\nconsole.log(V);\n` },
];

/** The public subpath of a tier folder, or null when the folder has no subpath of that shape. */
export function subpathOfFolder(folder) {
  const [top, name, ...rest] = folder.split('/');
  if (!name || rest.length) return null;
  if (top === 'core') return name;
  if (top === 'common') return `common/${name}`;
  return null;
}

/**
 * All cases for a package.json (its `exports`) and a tier manifest. Returns { cases, inventory }; the inventory says
 * where the list came from and which tier folders have no public subpath. Throws when the manifest is unusable or
 * yields no tier case (an empty list must not pass as "nothing got worse").
 */
export function buildCases(pkgJson, tiersFile = TIERS_FILE) {
  if (!existsSync(tiersFile)) throw new Error(`tier manifest ${tiersFile} not found`);
  const raw = readFileSync(tiersFile);
  const tiers = JSON.parse(raw.toString('utf8'));
  if (!tiers.folders || typeof tiers.folders !== 'object') throw new Error(`${tiersFile}: no "folders" map`);
  const exportKeys = new Set(Object.keys(pkgJson.exports ?? {}).map((k) => k.replace(/^\.\/?/, '')));
  if (!exportKeys.size) throw new Error(`${pkgJson.name}: package.json has no exports`);
  const tierCases = [];
  const withoutSubpath = [];
  const folders = Object.entries(tiers.folders).filter(([, v]) => CASE_TIERS.includes(v.tier)).sort(([a], [b]) => a.localeCompare(b));
  for (const [folder, v] of folders) {
    const sub = subpathOfFolder(folder);
    if (!sub || !exportKeys.has(sub)) { withoutSubpath.push(`${folder} (${v.tier})`); continue; }
    tierCases.push({
      name: `${v.tier}: ${sub} (import *)`,
      kind: 'tier',
      tier: v.tier,
      folder,
      subpath: `./${sub}`,
      source: `import * as V from ${JSON.stringify(`${PKG}/${sub}`)};\nconsole.log(V);\n`,
    });
  }
  if (!tierCases.length) throw new Error(`${tiersFile}: no folder of the tiers ${CASE_TIERS.join(', ')} has a public subpath in ${pkgJson.name}`);
  const cases = [...fixedCases, ...tierCases];
  const names = new Set();
  for (const c of cases) { if (names.has(c.name)) throw new Error(`duplicate case name ${c.name}`); names.add(c.name); }
  return {
    cases,
    inventory: {
      tiersFile,
      tiersSha256: createHash('sha256').update(raw).digest('hex'),
      tiers: CASE_TIERS,
      fixed: fixedCases.length,
      tier: tierCases.length,
      total: cases.length,
      tierFolders: folders.length,
      withoutSubpath,
    },
  };
}

export const caseDirName = (name) => name.replace(/[^a-z0-9]+/gi, '_');

// What a consumer installs next to the archive so the cases resolve. react and react-dom at the version the
// archive itself is developed against. react-is: the archive inlines prop-types, whose code imports `react-is`
// without the package declaring it (found 2026-12-15); a consumer has to provide it. 16.13.1 is the version
// prop-types 15 depends on and the one the Vanguard repository resolves.
export function consumerSteps(pkgJson) {
  const reactVersion = pkgJson.devDependencies?.react || '19.2.0';
  return [
    { name: 'react', specs: [`react@${reactVersion}`, `react-dom@${pkgJson.devDependencies?.['react-dom'] || reactVersion}`] },
    { name: 'undeclared imports', specs: ['react-is@16.13.1'] },
  ];
}

/** Integer-byte metrics gated by both probes, per case (plan 02 §1: +1 % gzip, +0 lazy chunks). */
export function caseMetrics(rows, gzipKey) {
  const m = new Map();
  for (const c of rows) {
    m.set(`${c.case} | eager gzip bytes`, c[gzipKey]);
    m.set(`${c.case} | lazy chunks`, c.lazyChunks);
  }
  return m;
}

/** Problems that make a probe result unusable as evidence (used for --check baselines and --from results). */
export function probeResultProblems(doc) {
  const problems = [];
  if (!Array.isArray(doc.cases) || !doc.cases.length) problems.push('no cases');
  else {
    for (const c of doc.cases) {
      if (typeof c.case !== 'string') problems.push('a case without a name');
      else if (c.error) problems.push(`case ${c.case} failed: ${String(c.error).split('\n')[0]}`);
      else if (!Number.isInteger(c.eagerGzipBytes) || !Number.isInteger(c.lazyChunks)) problems.push(`case ${c.case} has no integer eagerGzipBytes/lazyChunks (a result of an older tool version)`);
    }
  }
  if (doc.errors?.length) problems.push(`${doc.errors.length} case(s) failed to build`);
  return problems;
}
