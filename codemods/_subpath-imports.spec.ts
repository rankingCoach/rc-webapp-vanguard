import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { createReport } from './lib/common.mjs';
import { buildExportMap, createTransform } from './subpath-imports/index.mjs';

const root = path.resolve(__dirname, '..');
const exportMap = buildExportMap(root);
const run = (input: string, options = {}) => {
  const report = createReport('subpath-imports');
  const output = createTransform(exportMap, options)('/x/file.tsx', input, report);
  return { output, report };
};

describe('subpath-imports: export map', () => {
  it('comes from src/index.ts + package.json exports, values and types alike', () => {
    expect(exportMap.map.get('Select')).toBe('Select');
    expect(exportMap.map.get('SelectProps')).toBe('Select');
    expect(exportMap.map.get('Text')).toBe('Text');
    const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
    for (const sub of new Set<string>(exportMap.map.values())) expect(pkg.exports[`./${sub}`], sub).toBeDefined();
  });

  // W3 spike (rc-webapp dry run): the 9 root names it left on the root import get the helpers/hooks subpaths.
  it.each([
    ['classNames', 'helpers'],
    ['hexToRgba', 'helpers'],
    ['sanitizeHtml', 'helpers'],
    ['lottieAnimation', 'helpers'],
    ['useMediaQuery', 'hooks'],
    ['useFormConfig', 'hooks'],
    ['FormConfigElement', 'hooks'],
    ['FormFieldType', 'hooks'],
    ['SVGObject', 'hooks'],
    ['useFormatNumberWithCurrency', 'hooks'], // W3 export gap
  ])('maps %s to ./%s', (name, sub) => {
    expect(exportMap.map.get(name)).toBe(sub);
  });

  it('keeps the ambient-activity singletons root-only (one module instance)', () => {
    expect(exportMap.map.has('useAmbientActive')).toBe(false);
    expect(exportMap.rootOnly.has('useAmbientActive')).toBe(true);
  });
});

describe('subpath-imports: transform (input → output)', () => {
  const cases: [string, string, string][] = [
    [
      'splits a root import per subpath, keeping order of first appearance',
      `import { Select, Text, SelectProps } from 'vanguard';`,
      `import { Select, SelectProps } from '@rankingcoach/vanguard/Select';\nimport { Text } from '@rankingcoach/vanguard/Text';`,
    ],
    [
      'keeps `import type` declarations type-only',
      `import type { SelectProps, TextProps } from 'vanguard';`,
      `import type { SelectProps } from '@rankingcoach/vanguard/Select';\nimport type { TextProps } from '@rankingcoach/vanguard/Text';`,
    ],
    [
      'keeps inline `type` specifiers and aliases',
      `import { type SelectProps, Select as VSelect } from 'vanguard';`,
      `import { type SelectProps, Select as VSelect } from '@rankingcoach/vanguard/Select';`,
    ],
    [
      'handles @rankingcoach/vanguard and double quotes',
      `import { Text } from "@rankingcoach/vanguard";`,
      `import { Text } from "@rankingcoach/vanguard/Text";`,
    ],
    [
      'leaves names without a subpath on the root import',
      `import { Text, useAmbientActive } from 'vanguard';`,
      `import { Text } from '@rankingcoach/vanguard/Text';\nimport { useAmbientActive } from 'vanguard';`,
    ],
    [
      'keeps comments above the statement',
      `// header\nimport { Text } from 'vanguard';\nconst a = 1;`,
      `// header\nimport { Text } from '@rankingcoach/vanguard/Text';\nconst a = 1;`,
    ],
    // W3 spike: rc-webapp's re-exports from the root and its one deep dist import, mapped by name like imports.
    [
      'rewrites a named re-export from the root, type-only kept',
      `export { PageSectionBackground, PageSectionRoundedEdges } from "vanguard";\nexport type { PageSectionProps } from "vanguard";`,
      `export { PageSectionBackground, PageSectionRoundedEdges } from "@rankingcoach/vanguard/PageSection";\nexport type { PageSectionProps } from "@rankingcoach/vanguard/PageSection";`,
    ],
    [
      'rewrites a deep dist import whose names have a subpath',
      `import { SplitViewElement } from "vanguard/dist/types/core/Modal/ModalSplitView/ModalSplitView";`,
      `import { SplitViewElement } from "@rankingcoach/vanguard/Modal";`,
    ],
    [
      'leaves subpath imports alone',
      `import { Text } from '@rankingcoach/vanguard/Text';`,
      `import { Text } from '@rankingcoach/vanguard/Text';`,
    ],
  ];
  it.each(cases)('%s', (_, input, expected) => {
    expect(run(input).output).toBe(expected);
  });

  // R1 review 16 F2: a deep dist import is keyed by its source path + name, never by the name alone.
  it('leaves a deep dist name that the subpath does not export from that source file (manual)', () => {
    const input = `import { SliderProps } from "vanguard/dist/types/core/SlideCarousel/SlideCarousel";`;
    const { output, report } = run(input);
    expect(output).toBe(input);
    expect(report.skipped.map((s: { reason: string }) => s.reason)).toEqual(['deep-dist-import']);
  });

  it('moves only the deep dist names declared in that file, the rest stays manual', () => {
    const { output, report } = run(
      `import { SplitViewElement, SliderProps } from "vanguard/dist/types/core/Modal/ModalSplitView/ModalSplitView";`,
    );
    expect(output).toBe(
      `import { SplitViewElement } from "@rankingcoach/vanguard/Modal";\nimport { SliderProps } from "vanguard/dist/types/core/Modal/ModalSplitView/ModalSplitView";`,
    );
    expect(report.skipped.map((s: { reason: string }) => s.reason)).toEqual(['deep-dist-import']);
  });

  // G5 (exports closed): every remaining deep dist specifier is rewritten or reported, never silently left.
  it('reports deep dist chunk imports, re-exports, dynamic imports and ambient module declarations', () => {
    const input = [
      `import { Button } from '@rankingcoach/vanguard/dist/index-Button.js';`,
      `export { Text } from 'vanguard/dist/types/core/Text/Text';`,
      `const m = import('vanguard/dist/index-Modal.js');`,
      `declare module 'vanguard/dist/index-OverlayStackingService.js' {}`,
    ].join('\n');
    const { output, report } = run(input);
    expect(output).toBe(input.replace(`export { Text } from 'vanguard/dist/types/core/Text/Text';`, `export { Text } from '@rankingcoach/vanguard/Text';`));
    expect(report.skipped.map((s: { reason: string }) => s.reason)).toEqual([
      'deep-dist-import',
      'deep-dist-import',
      'deep-dist-declaration',
    ]);
  });

  // Coverage C2 rows 4/5: reachable only through ./dist/* in 4.0, not exported in 5.0; named so the site says why.
  it('names deep imports of AIAssistantPanel and AutocompleteWithAnchor as not exported in 5.0', () => {
    const input = [
      `import { AIAssistantPanel } from 'vanguard/dist/types/core/AIAssistant/AIAssistentPanel/AIAssistantPanel';`,
      `import { AutocompleteWithAnchor } from '@rankingcoach/vanguard/dist/types/core/AutocompleteWithAnchor/AutocompleteWithAnchor';`,
      `const m = import('vanguard/dist/index-AutocompleteWithAnchor.js');`,
      `export { AIAssistantPanel as Panel } from 'vanguard/dist/types/core/AIAssistant/AIAssistentPanel/AIAssistantPanel';`,
      `declare module 'vanguard/dist/types/core/AutocompleteWithAnchor/AutocompleteWithAnchor' {}`,
      `import { Button } from 'vanguard/dist/index-Button.js';`,
    ].join('\n');
    const { output, report } = run(input);
    expect(output).toBe(input);
    expect(report.skipped.map((s: { reason: string; detail: string }) => [s.reason, s.detail])).toEqual([
      ['not-exported-in-5', 'AIAssistantPanel'],
      ['not-exported-in-5', 'AutocompleteWithAnchor'],
      ['not-exported-in-5', 'AutocompleteWithAnchor'],
      ['not-exported-in-5', 'AIAssistantPanel'],
      ['not-exported-in-5', 'AutocompleteWithAnchor'],
      ['deep-dist-import', 'vanguard/dist/index-Button.js'],
    ]);
  });

  // Coverage C2 row 6: SelectOnChange left the default bundle (WordPress keeps it); its (event, option) shape has no
  // 5.0 type to move to, so the site names the replacement for a person.
  it('reports SelectOnChange from the root or a deep path as a removed type and still moves the other names', () => {
    const { output, report } = run(
      [
        `import { Select, type SelectOnChange } from 'vanguard';`,
        `import type { SelectOnChange as OnChange } from 'vanguard/dist/types/core/Select/Select';`,
      ].join('\n'),
    );
    expect(output).toBe(
      [
        `import { Select } from '@rankingcoach/vanguard/Select';`,
        `import { type SelectOnChange } from 'vanguard';`,
        `import type { SelectOnChange as OnChange } from 'vanguard/dist/types/core/Select/Select';`,
      ].join('\n'),
    );
    expect(report.skipped.map((s: { reason: string; detail: string }) => [s.reason, s.detail])).toEqual([
      ['removed-type', "SelectOnChange: NonNullable<SelectProps['onValueChange']>"],
      ['removed-type', "SelectOnChange: NonNullable<SelectProps['onValueChange']>"],
    ]);
  });

  it('reports the removed utility export and its old aliases as manual style migrations', () => {
    const { output, report } = run([
      `import { Text, VanguardStyle as style } from 'vanguard';`,
      `import { dFlex } from '@globalStyles';`,
      `import utilities from '@globalStyles.module.scss';`,
    ].join('\n'));
    expect(output).toContain(`import { Text } from '@rankingcoach/vanguard/Text';`);
    expect(output).toContain(`import { VanguardStyle as style } from 'vanguard';`);
    expect(report.skipped.map(({ reason, detail }) => [reason, detail])).toEqual([
      ['removed-utility-styles', 'VanguardStyle was removed from the app entry. Move the declarations to component CSS. WordPress keeps a deprecated 27-key subset.'],
      ['removed-utility-styles', '@globalStyles was removed from Vanguard. Move the declarations to component CSS if this alias points to Vanguard.'],
      ['removed-utility-styles', '@globalStyles.module.scss was removed from Vanguard. Move the declarations to component CSS if this alias points to Vanguard.'],
    ]);

    const aliasOnly = `import { dFlex } from '@globalStyles';`;
    expect(run(aliasOnly).output).toBe(aliasOnly);
    expect(run(aliasOnly).report.skipped[0]?.reason).toBe('removed-utility-styles');
  });

  // Coverage C2 row 19: a tsconfig `paths` alias onto files resolves `vanguard/Select` as a file path, never through the
  // package `exports`; reported, the config is not edited.
  it('reports a tsconfig paths alias under the package name and leaves the file as it is', () => {
    const tsconfig = `{
  // JSONC, as tsc reads it
  "compilerOptions": {
    "paths": {
      "@src/*": ["./src/*"],
      "vanguard": ["./node_modules/@rankingcoach/vanguard"],
      "vanguard/*": ["./node_modules/@rankingcoach/vanguard/*"],
    }
  }
}
`;
    const report = createReport('subpath-imports');
    const output = createTransform(exportMap)('/x/tsconfig.default.json', tsconfig, report);
    expect(output).toBe(tsconfig);
    expect(report.skipped.map((s: { line: number; reason: string; detail: string }) => [s.line, s.reason, s.detail])).toEqual([
      [7, 'ts-paths-alias', 'vanguard/* → ./node_modules/@rankingcoach/vanguard/*'],
    ]);
  });

  it('honours --to', () => {
    expect(run(`import { Text } from 'vanguard';`, { to: 'vanguard' }).output).toBe(
      `import { Text } from 'vanguard/Text';`,
    );
  });

  it('is idempotent', () => {
    const once = run(`import { Select, Text, useAmbientActive } from 'vanguard';`).output;
    expect(run(once).output).toBe(once);
  });

  it.each([
    ["lazy(() => import('vanguard').then((module) => ({ default: module.VideoPlayer })))", 'VideoPlayer'],
    ['lazy(() => import("vanguard").then((module) => ({ AIAssistant: module.AIAssistant })))', 'AIAssistant'],
    ["import('vanguard').then(module => module.VideoPlayer)", 'VideoPlayer'],
  ])('moves a dynamic import that only reads one mapped subpath', (input, subpath) => {
    const { output, report } = run(input);
    expect(output).toBe(input.replace('vanguard', `@rankingcoach/vanguard/${subpath}`));
    expect(report.skipped).toEqual([]);
    expect(run(output).output).toBe(output);
  });

  it.each([
    "import('vanguard').then(m => ({ AIAssistant: m.AIAssistant, VideoPlayer: m.VideoPlayer }))",
    "import('vanguard').then(m => ({ player: m.VideoPlayer, module: m }))",
    "import('vanguard').then(m => processModule(m))",
    "import('vanguard').then(m => m.VideoPlayer, onError)",
    "import('vanguard').then(m => m[whichExport])",
  ])('reports a dynamic import whose whole module or multiple modules may be needed', (input) => {
    const { output, report } = run(input);
    expect(output).toBe(input);
    expect(report.skipped.map((site: { reason: string }) => site.reason)).toEqual(['dynamic-import-of-root']);
  });

  it('lists what it cannot rewrite and leaves it untouched', () => {
    const input = [
      `import * as V from 'vanguard';`,
      `import 'vanguard';`,
      `export * from 'vanguard';`,
      `import { X } from 'vanguard/dist/types/core/X/X';`,
      `const m = import('vanguard');`,
      `import { useAmbientActive } from 'vanguard';`,
    ].join('\n');
    const { output, report } = run(input);
    expect(output).toBe(input);
    expect(report.skipped.map((s: { reason: string }) => s.reason).sort()).toEqual([
      'deep-dist-import',
      'dynamic-import-of-root',
      'name-without-subpath',
      'namespace-import',
      're-export-from-root',
      'side-effect-import',
    ]);
  });

  it('counts statements and specifiers', () => {
    const { report } = run(
      `import { Select, Text, SelectProps } from 'vanguard';\nimport type { TextProps } from 'vanguard';`,
    );
    expect(report.counts).toEqual({
      'statements-rewritten': 2,
      'specifiers-moved': 4,
      'subpath-imports-emitted': 3,
      'type-only-statements': 1,
    });
  });
});
