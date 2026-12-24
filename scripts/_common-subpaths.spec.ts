import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import sass from 'sass';
import ts from 'typescript5';
import { describe, expect, test } from 'vitest';
import { writeScssPartial } from './build-subpaths.mjs';
import {
  commonSubpathPlan,
  exportStatements,
  rootIndexClashes,
  scssPartialSubpaths,
  scssSubpaths,
  wordpressDrift,
} from './common-subpaths.mjs';
import { subpathPlan } from '../codemods/lib/subpath-plan.mjs';
import counts from './entry-counts.json' with { type: 'json' };

/**
 * 5.0 export wiring for `common` (scripts/common-subpaths.mjs): one `./common/<Name>` subpath per component directory,
 * common/core name clashes subpath-only, the WordPress entry frozen at its 4.0 export statements, counts in one file.
 */
const root = path.resolve(__dirname, '..');
// The pinned Sass types omit the existing option used to silence warnings on newer Sass versions.
type SassCompileOptions = NonNullable<Parameters<typeof sass.compileString>[1]> & { silenceDeprecations: ['import'] };

type Item = { name: string; subpath: string; entries: string[]; scss: string | null; clashesWithCore: boolean };
const plan: Item[] = commonSubpathPlan(root);

describe('common subpaths', () => {
  test('one ./common/<Name> subpath per src/common component directory, counted in entry-counts.json', () => {
    expect(plan.length).toBe(counts.commonSubpaths);
    for (const { name, subpath, entries, scss } of plan) {
      expect(subpath).toBe(scss ? `./common/${name}/${path.basename(scss)}` : `./common/${name}`);
      for (const file of [...entries, ...(scss ? [scss] : [])]) expect(fs.existsSync(path.join(root, file)), file).toBe(true);
    }
  });

  test('every src/common directory gets a subpath: component, multi-module folder or scss-only', () => {
    const dirs = fs.readdirSync(path.join(root, 'src/common'), { withFileTypes: true }).filter((d) => d.isDirectory());
    expect(plan.map((item) => item.name)).toEqual(dirs.map((d) => d.name).sort((a, b) => a.localeCompare(b, 'en')));
    const byName = Object.fromEntries(plan.map((item) => [item.name, item]));
    expect(byName.FileDrop.entries).toContain('src/common/FileDrop/use-file-drop-zone.ts');
    expect(byName['upselling-triggers'].entries).toContain('src/common/upselling-triggers/AdsUpsell/AdsUpsell.tsx');
    expect(byName.LiteralModalHeader).toMatchObject({ entries: [], scss: 'src/common/LiteralModalHeader/LiteralModalHeader.module.scss' });
    expect(plan.flatMap((item) => item.entries).filter((file) => /(^|\/)_|\.(spec|stories)\./.test(file))).toEqual([]);
  });

  // rc's BusinessProfileBodyPlaceholder builds a CardSection skeleton from its classes
  test('CardSection ships its CSS modules by file', () => {
    expect(scssSubpaths(root).map((item: { subpath: string }) => item.subpath)).toEqual(
      expect.arrayContaining([
        './common/CardSection/CardSection.module.scss',
        './common/CardSection/CardSectionStack/CardSectionStack.module.scss',
      ]),
    );
  });

  // W3 swap of rc `_common` (export gaps): side modules rc-webapp imports next to the component.
  test.each([
    ['AIBudgetEnd', 'src/common/AIBudgetEnd/AIBudgetEnd.data.ts'],
    ['ListingServiceTitle', 'src/common/ListingServiceTitle/ListingServiceDisconnectButton/ListingServiceDisconnectButton.tsx'],
    ['QrCodeSvg', 'src/common/QrCodeSvg/qr-code-module-rows.ts'],
  ])('the %s subpath also re-exports %s', (name, file) => {
    expect(plan.find((item) => item.name === name)?.entries).toContain(file);
  });

  // W3 class-A swap, round 2: names rc-webapp imports from inside these folders (and a folder's index.ts barrel is its
  // public surface, so a barrel-declared name is reachable too)
  test.each([
    ['ListingServiceConnectionStatus', ['ListingServiceConnectionPlaceholder']],
    ['Tutorial', ['TutorialStep']],
    ['LanguageSelect', ['useLanguageOptions']],
    ['EntityListPage', ['EntityListError', 'ColumnDef', 'EntityListConfig']],
    ['WebsitePreview', ['BridgeStatus', 'ElementMeta', 'ElementSelection', 'withEditorParams']],
    ['ChartLegendLine', ['ChartLegendSeries']],
    ['ShortenUrlModal', ['ShortenUrlModal', 'MIN_URL_LENGTH_TOBE_SHORTENED']],
    [
      'BusinessLogoSquareEditor',
      [
        'BusinessLogoSquareEditorModal',
        'renderBusinessLogoSquareAsDataUrl',
        'BUSINESS_LOGO_SOURCE_SIZE',
        'BusinessLogoSquareTransformation',
      ],
    ],
    ['ListPage', ['ListPageEmpty', 'ListPageHeaderWithActions']],
    ['ReviewCard', ['ReviewCardSkeleton']],
    ['FlatPage', ['FlatPage', 'FlatPageSection', 'FlatPageBackLink', 'FlatPageBackLinkProps', 'FlatPageSectionProps']],
    // sweep round 4 (inventory/g1-exports/sweep-round4.md): modules rc-webapp imports from inside these folders
    ['AgentFace', ['AgentFace', 'useReducedMotion']],
    [
      'EntityListPage',
      [
        'EntityListPage',
        'useInfiniteScrollSentinel',
        'useDebouncedValue',
        'useInfiniteAccumulator',
        'UseInfiniteAccumulatorResult',
        'escapeOData',
        'buildSearchFilters',
        'buildColumnFilters',
        'combineFilters',
        'EntityListLayout',
        'PaginationConfig',
        'Pager',
        'PagerProps',
      ],
    ],
    ['StatisticsBoard', ['StatisticsBoard', 'StatisticsBoardItem', 'StatisticsBoardItemProps', 'CardType']],
    ['ReviewCard', ['ReviewCardFormAskExtraPermissions', 'ReviewCardFormAskExtraPermissionsProps']],
    ['LandingPage', ['LandingCta', 'LandingPageLayout']],
    ['ListPage', ['ListPageSliceType', 'ListPageSwitchGroup', 'ListPageSwitchGroupProps']],
    ['WebsitePreview', ['SelectionActionsBar', 'SelectionActionsBarProps', 'SelectionActionsOverlay', 'SelectionActionsOverlayProps']],
    ['WebReputationVsCompetitors', ['WebReputationVsCompetitors', 'WebReputationVsCompetitorsLoading']],
    // W3 next-tarball-prep-2 §5.1: rc's CompetitionChartMobile renders the scale and the annotation list (view leaves)
    [
      'CompetitionChart',
      [
        'CompetitionChart',
        'CompetitionChartScale',
        'CompetitionChartScaleProps',
        'CompetitionChartAnnotationList',
        'CompetitionChartAnnotationListProps',
      ],
    ],
    // rc-webapp imports these from the package instead of keeping its own copies
    ['CardSection', ['CardSection', 'CardSectionProps', 'cardSectionFullWidth', 'CardSectionStack', 'CardSectionStackProps']],
    ['ReviewCard', ['ReviewCardFormUpsellMessage', 'ReviewCardFormUpsellMessageProps']],
    ['FBAndIGConnectModal', ['FBAndIGConnectModal', 'FBAndIGConnectModalProps', 'FBAnsIGConnectModal', 'FBAnsIGConnectModalProps']],
  ])('the %s subpath exports %j', (name, names) => {
    const entries = plan.find((item) => item.name === name)?.entries.map((file: string) => path.join(root, file)) ?? [];
    const program = ts.createProgram(entries, {
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      jsx: ts.JsxEmit.ReactJSX,
      noEmit: true,
      skipLibCheck: true,
    });
    const checker = program.getTypeChecker();
    const exported = entries.flatMap((file: string) => {
      const module = checker.getSymbolAtLocation(program.getSourceFile(file) as ts.SourceFile);
      return module ? checker.getExportsOfModule(module).map((symbol) => symbol.name) : [];
    });
    expect(names.filter((n) => !exported.includes(n))).toEqual([]);
  });

  // a mixin partial rc-webapp `@import`s from outside the folder: [folder, partial, a consumer rule, a Vanguard name it must not leak]
  test.each([
    ['SurfaceCard', 'surface-card', '.x { @include surface-card; }', '$card-radius-page'],
    [
      'FileDrop',
      'file-drop-target',
      '.x { @include ado-input-file-drop-target-ring(8px); &.over { @include ado-input-file-drag-over-ring; } }',
      '$x3',
    ],
  ])('the %s mixin partial ships as a Sass subpath, compiling as from source and leaking nothing', (dir, name, rule, leak) => {
    expect(scssPartialSubpaths(root)).toContainEqual({
      subpath: `./common/${dir}/${name}.scss`,
      file: `src/common/${dir}/_${name}.scss`,
    });
    const out = fs.mkdtempSync(path.join(os.tmpdir(), 'vg-partial-'));
    try {
      writeScssPartial(root, `src/common/${dir}/_${name}.scss`, out);
      const styles = { findFileUrl: (url: string) => (url.startsWith('@styles/') ? pathToFileURL(path.join(root, 'src/styles', url.slice(8))) : null) };
      const consumer = `@import "common/${dir}/${name}"; ${rule}`;
      const source = sass.compileString(consumer, {
        importers: [styles],
        loadPaths: [path.join(root, 'src')],
        silenceDeprecations: ['import'],
      } as SassCompileOptions).css;
      const shipped = sass.compileString(consumer, { loadPaths: [out], silenceDeprecations: ['import'] } as SassCompileOptions).css;
      expect(source).toContain('{');
      expect(shipped).toBe(source);
      expect(() =>
        sass.compileString(`@import "common/${dir}/${name}"; .y { a: ${leak}; }`, {
          loadPaths: [out],
          silenceDeprecations: ['import'],
        } as SassCompileOptions),
      ).toThrow(/Undefined variable/);
    } finally {
      fs.rmSync(out, { recursive: true, force: true });
    }
  });

  test('the root index exports the environment and the ambient-activity singletons (one module instance)', () => {
    const index = fs.readFileSync(path.join(root, 'src/index.ts'), 'utf8');
    for (const name of [
      'VanguardEnvironmentProvider',
      'useVanguardEnvironment',
      'useIsVanguardEnvironmentProvided',
      'useIsFeatureEnabled',
      'DEFAULT_VANGUARD_ENVIRONMENT',
      'installAmbientActivity',
      'isAmbientActive',
      'subscribeAmbientActivity',
      'onAmbientActive',
      'reportAmbientRunningTurn',
      'isAmbientScrolling',
      'AMBIENT_IDLE_AFTER_MS',
      'AMBIENT_SCROLL_SETTLE_MS',
      'useAmbientActive',
      'useReportAmbientRunningTurn',
    ]) {
      expect(index, name).toMatch(new RegExp(`\\b${name}\\b`));
    }
  });

  test('a common directory named like a core one is never re-exported from the root index', () => {
    expect(plan.filter((item) => item.clashesWithCore).map((item) => item.name)).toContain('PageSection');
    expect(rootIndexClashes(root)).toEqual([]);
  });

  test('the logo editor common subpath includes the editor, its render/transformation modules and its modal', () => {
    const logo = plan.find((item) => item.name === 'BusinessLogoSquareEditor');
    expect(logo?.entries).toEqual([
      'src/common/BusinessLogoSquareEditor/BusinessLogoSquareEditor.tsx',
      'src/common/BusinessLogoSquareEditor/render-business-logo-square.ts',
      'src/common/BusinessLogoSquareEditor/business-logo-square-transformation.ts',
      'src/common/BusinessLogoSquareEditor/BusinessLogoSquareEditorModal.tsx',
    ]);
  });

  test('the hooks subpath exports the currency formatter', () => {
    const rootPlan: { name: string; values: string[] }[] = subpathPlan(root);
    expect(rootPlan.find((entry) => entry.name === 'hooks')?.values).toContain('useFormatNumberWithCurrency');
  });

  test('the legacy Select change type is public only through WordPress', () => {
    for (const file of ['src/index.ts', 'src/core/Select/index.ts']) {
      const statements = exportStatements(fs.readFileSync(path.join(root, file), 'utf8')) as string[];
      expect(statements.filter((statement) => /\bSelectOnChange\b/.test(statement)), file).toEqual([]);
    }

    const wordpress = exportStatements(fs.readFileSync(path.join(root, 'src/index-wordpress.ts'), 'utf8')) as string[];
    expect(wordpress.join(' ')).toMatch(/\bSelectOnChange\b/);
  });

  // D21 (owner, 2026-12-12): WordPress adapts to 5.0. Every statement added to the 4.0 set is listed, with its reason,
  // in scripts/wordpress-5.0-additions.json; nothing of 4.0 is removed.
  test('the WordPress entry keeps its 4.0 export statements plus the reviewed 5.0 additions', () => {
    expect(wordpressDrift(root)).toEqual({ added: [], removed: [] });
  });

  test('VanguardStyle is WordPress-only and retains exactly the keys used by WordPress', async () => {
    const defaultEntry = exportStatements(fs.readFileSync(path.join(root, 'src/index.ts'), 'utf8')) as string[];
    expect(defaultEntry.find((statement) => /\bVanguardStyle\b/.test(statement))).toBeUndefined();

    const { VanguardStyle } = await import('../src/wordpress/VanguardStyle');
    expect(Object.keys(VanguardStyle).sort()).toEqual([
      'alignContentCenter',
      'alignItemsCenter',
      'alignItemsStart',
      'dFlex',
      'dFlexColumn',
      'flexGrow1',
      'flexGrow4',
      'flexWrap',
      'gap1',
      'gap4',
      'gap8',
      'gap9',
      'justifyContentCenter',
      'justifyContentEnd',
      'justifyContentStart',
      'mb0',
      'mb1',
      'mb2',
      'mb3',
      'mb4',
      'mr3',
      'mt1',
      'mt2',
      'mt3',
      'mt4',
      'p0_5',
      'textAlignCenter',
    ]);
  });

  test('the WordPress entry exports the 5.0 table parts and their types', () => {
    const wordpress = (exportStatements(fs.readFileSync(path.join(root, 'src/index-wordpress.ts'), 'utf8')) as string[]).join(' ');
    for (const name of [
      'TablePageSummary',
      'TablePageSummaryProps',
      'TableToolbar',
      'TableToolbarProps',
      'DataTableRowsPerPage',
      'DataTableRowsPerPageProps',
      'DataTableSelectionCount',
      'DataTableSelectionCountProps',
    ]) {
      expect(wordpress, name).toMatch(new RegExp(`\\b${name}\\b`));
    }
  });

  test('the WordPress entry exports Tooltip and its part prop types', () => {
    const wordpress = (exportStatements(fs.readFileSync(path.join(root, 'src/index-wordpress.ts'), 'utf8')) as string[]).join(' ');
    for (const name of [
      'Tooltip',
      'TooltipArrowProps',
      'TooltipPopupProps',
      'TooltipRootProps',
      'TooltipTriggerProps',
    ]) {
      expect(wordpress, name).toMatch(new RegExp(`\\b${name}\\b`));
    }
  });

  test('export statements are read without comments and with whitespace collapsed', () => {
    expect(exportStatements("// x\nexport {\n  A,\n  B } from './a';\n/* y */export * from './b';\nconst c = 1;")).toEqual([
      "export { A, B } from './a'",
      "export * from './b'",
    ]);
  });
});
