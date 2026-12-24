/**
 * 5.0 export wiring for `common` (G1 plan, applied after G3's config-engine merge; this file touches no G3 file):
 * 1. every src/common/<Name> component directory gets the subpath `@rankingcoach/vanguard/common/<Name>`;
 * 2. a name that is both src/common/<Name> and src/core/<Name> (e.g. PageSection) is subpath-only: src/index.ts never
 *    re-exports that common directory;
 * 3. src/index-wordpress.ts keeps its reviewed 4.0 export statements (scripts/wordpress-4.0-exports.json, from tag
 *    v4.0.0-release-ui-sdk.840) plus the reviewed 5.0 additions, each with its reason (scripts/wordpress-5.0-additions.json, D21);
 * 4. the entry-point counts the package specs pin live in one place: scripts/entry-counts.json.
 *
 * Usage: node scripts/common-subpaths.mjs --print-exports [root]   package.json `exports` entries for ./common/<Name>
 *        node scripts/common-subpaths.mjs --print-entries [root]   vite lib `entry` additions for the same
 *        node scripts/common-subpaths.mjs --pin-wordpress <file>    print a WordPress entry's export statements
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ENTRY_FILES = ['index.ts', 'index.tsx'];

const dirsOf = (dir) =>
  fs.existsSync(dir)
    ? fs
        .readdirSync(dir, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
    : [];

/**
 * The entry file of src/common/<dir>: its index barrel when it has one (the folder's declared public surface, a
 * superset of the component file), else <Name>.tsx/.ts, else null.
 */
const componentFileOf = (root, dir) => {
  const name = path.basename(dir);
  for (const file of [...ENTRY_FILES, `${name}.tsx`, `${name}.ts`]) {
    if (fs.existsSync(path.join(root, dir, file))) return `${dir}/${file}`;
  }
  return null;
};

const PUBLIC_MODULE = /^[^_].*\.(tsx?|mts|cts)$/;
const NOT_PUBLIC = /\.(spec|stories|d)\.|\.stories\.|\.module\./;

/**
 * The entry modules of a src/common folder: its component file; else (a multi-module folder such as FileDrop or
 * upselling-triggers) every public top-level module plus, per public subfolder, the same rule again.
 */
/**
 * Side modules a component subpath also re-exports, because rc-webapp imports them next to the component (W3 swap of
 * rc `_common`): src/common/<Name>-relative paths.
 */
export const EXTRA_ENTRY_MODULES = {
  AIBudgetEnd: ['AIBudgetEnd.data.ts'],
  ListingServiceTitle: ['ListingServiceDisconnectButton/ListingServiceDisconnectButton.tsx'],
  QrCodeSvg: ['qr-code-module-rows.ts'],
  AgentFace: ['useReducedMotion.ts'],
  LandingPage: ['landingPage.types.ts'],
  StatisticsBoard: ['StatisticsBoardItem/StatisticsBoardItem.tsx'],
  WebsitePreview: ['SelectionActionsBar/SelectionActionsBar.tsx', 'SelectionActionsBar/SelectionActionsOverlay.tsx'],
  CompetitionChart: [
    'CompetitionChartScale/CompetitionChartScale.tsx',
    'CompetitionChartAnnotationList/CompetitionChartAnnotationList.tsx',
  ],
  FlatPage: ['FlatPageSection.tsx', 'FlatPageBackLink/FlatPageBackLink.tsx'],
  BusinessLogoSquareEditor: ['render-business-logo-square.ts', 'business-logo-square-transformation.ts'],
  ListPage: [
    'ListPage.slice.type.ts',
    'ListPageEmpty/ListPageEmpty.tsx',
    'ListPageHeaderWithActions/ListPageHeaderWithActions.tsx',
    'ListPageSwitchGroup/ListPageSwitchGroup.tsx',
  ],
  ReviewCard: [
    'ReviewCardSkeleton/ReviewCardSkeleton.tsx',
    'ReviewCardForm/ReviewCardFormAskExtraPermissions/ReviewCardFormAskExtraPermissions.tsx',
    'ReviewCardForm/ReviewCardFormUpsellMessage/ReviewCardFormUpsellMessage.tsx',
  ],
  ChartLegendLine: ['chart-legend-line.types.ts'],
  EntityListPage: [
    'EntityListError/EntityListError.tsx',
    'Pager/Pager.tsx',
    'hooks/useDebouncedValue.ts',
    'hooks/useInfiniteAccumulator.ts',
    'hooks/useInfiniteScrollSentinel.ts',
    'odata-filters.ts',
    'types.ts',
  ],
  LanguageSelect: ['use-language-options.ts'],
  ListingServiceConnectionStatus: ['ListingServiceConnectionPlaceholder/ListingServiceConnectionPlaceholder.tsx'],
  ShortenUrlModal: ['ShortenUrlModal.formConfig.ts'],
  Tutorial: ['TutorialStep/TutorialStep.tsx'],
  CardSection: ['CardSectionStack/CardSectionStack.tsx'],
};

const entriesOfDir = (root, dir) => {
  const component = componentFileOf(root, dir);
  const extras = (EXTRA_ENTRY_MODULES[path.basename(dir)] ?? []).map((file) => `${dir}/${file}`);
  if (component) return [component, ...extras];
  const files = fs
    .readdirSync(path.join(root, dir), { withFileTypes: true })
    .filter((entry) => entry.isFile() && PUBLIC_MODULE.test(entry.name) && !NOT_PUBLIC.test(entry.name))
    .map((entry) => `${dir}/${entry.name}`);
  const nested = dirsOf(path.join(root, dir))
    .filter((sub) => !sub.startsWith('_'))
    .flatMap((sub) => entriesOfDir(root, `${dir}/${sub}`));
  return [...files, ...nested].sort();
};
const additionalEntries = new Map([
  ['BusinessLogoSquareEditor', ['BusinessLogoSquareEditorModal.tsx']],
]);

const entriesOf = (root, name) => {
  const dir = `src/common/${name}`;
  return [
    ...entriesOfDir(root, dir),
    ...(additionalEntries.get(name) ?? []).map((file) => `${dir}/${file}`),
  ];
};

/** A folder with no module but one CSS module (LiteralModalHeader): shipped as that scss file. */
const scssOnlyOf = (root, name) => {
  const files = fs.readdirSync(path.join(root, 'src/common', name)).filter((file) => file.endsWith('.module.scss'));
  return files.length === 1 ? `src/common/${name}/${files[0]}` : null;
};

/**
 * One subpath per src/common directory, sorted by name: `./common/<Name>` for its entry modules, or
 * `./common/<Name>/<file>.module.scss` for a scss-only folder.
 */
export const commonSubpathPlan = (root) => {
  const core = new Set(dirsOf(path.join(root, 'src/core')));
  return dirsOf(path.join(root, 'src/common'))
    .map((name) => {
      const entries = entriesOf(root, name);
      const scss = entries.length ? null : scssOnlyOf(root, name);
      const subpath = scss ? `./common/${name}/${path.basename(scss)}` : `./common/${name}`;
      return { name, subpath, entries, scss, clashesWithCore: core.has(name) };
    })
    .filter((item) => item.entries.length || item.scss)
    .sort((a, b) => a.name.localeCompare(b.name, 'en'));
};

/**
 * Folders whose CSS modules rc-webapp imports by file (its own markup uses the classes): every `*.module.scss` below
 * them gets a subpath, like a scss-only folder's file.
 */
export const CSS_MODULE_DIRS = ['CardSection', 'upselling-triggers/ListingsUpsell'];

const scssBelow = (root, dir) =>
  fs
    .readdirSync(path.join(root, dir), { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.module.scss'))
    .map((entry) => path.relative(root, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'));

/** Every shipped CSS module: `{ subpath: './common/<path>', file: 'src/common/<path>' }`, sorted. */
export const scssSubpaths = (root) =>
  [
    ...commonSubpathPlan(root)
      .map((item) => item.scss)
      .filter(Boolean),
    ...CSS_MODULE_DIRS.flatMap((dir) => scssBelow(root, `src/common/${dir}`)),
  ]
    .sort()
    .map((file) => ({ subpath: `./${file.replace(/^src\//, '')}`, file }));

/**
 * Sass partials consumers `@import` for a mixin (W3: rc-webapp's 11 SurfaceCard importers). Shipped by
 * scripts/build-subpaths.mjs as a self-contained partial: its Vanguard style imports become a namespaced `@use` of
 * shipped copies, so importing it defines only its own mixin in the consumer's file.
 */
export const SCSS_PARTIALS = ['FileDrop/_file-drop-target.scss', 'SurfaceCard/_surface-card.scss'];

/** `{ subpath: './common/<dir>/<name>.scss', file: 'src/common/<dir>/_<name>.scss' }` per shipped partial. */
export const scssPartialSubpaths = () =>
  SCSS_PARTIALS.map((rel) => ({
    subpath: `./common/${rel.replace(/(^|\/)_([^/]+)$/, '$1$2')}`,
    file: `src/common/${rel}`,
  }));

/** package.json `exports` entries for the common subpaths (component folders, then CSS modules). */
export const commonExports = (root) => ({
  ...Object.fromEntries(
    commonSubpathPlan(root)
      .filter((item) => !item.scss)
      .map(({ name, subpath }) => [
        subpath,
        { types: `./dist/subpaths/common/${name}.d.ts`, import: `./dist/subpaths/common/${name}.js` },
      ]),
  ),
  ...Object.fromEntries(
    scssSubpaths(root).map(({ subpath, file }) => [subpath, `./dist/subpaths/${file.replace(/^src\//, '')}`]),
  ),
  ...Object.fromEntries(
    scssPartialSubpaths(root).map(({ subpath, file }) => [subpath, `./dist/subpaths/${file.replace(/^src\//, '')}`]),
  ),
});

/** vite lib `entry` additions: one per entry module, keyed by its src path without extension. */
export const commonEntries = (root) =>
  Object.fromEntries(
    commonSubpathPlan(root)
      .flatMap((item) => item.entries)
      .map((file) => [file.replace(/^src\//, '').replace(/\.(tsx?|mts|cts)$/, ''), file]),
  );

/** Clashing common directories that src/index.ts still re-exports (must be none). */
export const rootIndexClashes = (root) => {
  const index = fs.readFileSync(path.join(root, 'src/index.ts'), 'utf8');
  return commonSubpathPlan(root)
    .filter(({ name, clashesWithCore }) => clashesWithCore && index.includes(`'./common/${name}/`))
    .map(({ name }) => name);
};

/** A WordPress entry's export statements, comments dropped and whitespace collapsed, in source order. */
export const exportStatements = (source) =>
  source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:'"`])\/\/[^\n]*/g, '$1')
    .split(';')
    .map((statement) => statement.replace(/\s+/g, ' ').trim())
    .filter((statement) => statement.startsWith('export '));

export const wordpressDrift = (root) => {
  const read = (file) => JSON.parse(fs.readFileSync(path.join(root, 'scripts', file), 'utf8'));
  const legacyExports = read('wordpress-4.0-exports.json').map((statement) =>
    // D38 retains the name for WordPress with only the classes WordPress uses.
    statement === "export * as VanguardStyle from './styles/general.module.tsx'"
      ? "export { VanguardStyle } from './wordpress/VanguardStyle'"
      : statement,
  );
  const pinned = [...legacyExports, ...read('wordpress-5.0-additions.json').map(({ statement }) => statement)];
  const current = exportStatements(fs.readFileSync(path.join(root, 'src/index-wordpress.ts'), 'utf8'));
  return { added: current.filter((s) => !pinned.includes(s)), removed: pinned.filter((s) => !current.includes(s)) };
};

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const [flag, arg] = process.argv.slice(2);
  const root = path.resolve(arg ?? path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
  if (flag === '--pin-wordpress') {
    console.log(JSON.stringify(exportStatements(fs.readFileSync(arg, 'utf8')), null, 2));
  } else if (flag === '--print-exports') {
    console.log(JSON.stringify(commonExports(root), null, 2));
  } else if (flag === '--print-entries') {
    console.log(JSON.stringify(commonEntries(root), null, 2));
  } else {
    console.error('usage: common-subpaths.mjs --print-exports|--print-entries [root] | --pin-wordpress <file>');
    process.exit(2);
  }
}
