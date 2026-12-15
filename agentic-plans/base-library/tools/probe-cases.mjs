// The import-cost cases, shared by treeshake-probe.mjs (esbuild) and vite-probe/ (Vite) so both report the same
// cases under the same names. Add a case here, never in one probe only.
export const PKG = '@rankingcoach/vanguard';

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

// [{ name, source }] in reporting order. `source` is the consumer entry module.
export const cases = [
  ...Object.entries(named).map(([name, imports]) => ({
    name,
    source: imports.map(([sub, exported], i) => `import { ${exported} as X${i} } from ${JSON.stringify(sub ? `${PKG}/${sub}` : PKG)};`).join('\n')
      + `\nconsole.log(${imports.map((_, i) => `X${i}`).join(', ')});\n`,
  })),
  { name: 'root barrel: everything', source: `import * as V from ${JSON.stringify(PKG)};\nconsole.log(V);\n` },
];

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
