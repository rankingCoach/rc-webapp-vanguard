import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { createReport, formatReport, GUIDE_SECTIONS, guideAnchor, REASON_SECTIONS, runOnFiles } from './lib/common.mjs';

describe('runOnFiles: output that no longer parses is never written', () => {
  it('lists the file as output-does-not-parse and leaves it untouched, also with --write', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'codemod-parse-'));
    const file = path.join(dir, 'a.tsx');
    const ok = path.join(dir, 'b.tsx');
    fs.writeFileSync(file, `f("a");\n`);
    fs.writeFileSync(ok, `f("a");\n`);
    const report = createReport('t');
    const transform = (f: string, text: string) =>
      f === file ? text.replace('"a"', '"[x="y"]"') : text.replace('"a"', '"b"');
    runOnFiles([file, ok], transform, report, { write: true });
    expect(fs.readFileSync(file, 'utf8')).toBe(`f("a");\n`);
    expect(fs.readFileSync(ok, 'utf8')).toBe(`f("b");\n`);
    expect(report.filesChanged).toBe(1);
    expect(report.skipped.map((s: { reason: string }) => s.reason)).toEqual(['output-does-not-parse']);
    fs.rmSync(dir, { recursive: true });
  });
});

describe('guide anchors: every listed site names the migration guide section that covers it', () => {
  const g = (id: string) => `migration-guide-4-to-5.md#${id}`;
  it.each([
    ['subpath-imports', 'name-without-subpath', g('4-use-public-import-paths')],
    ['subpath-imports', 'deep-dist-import', g('package-entry-points-and-removed-types')],
    ['subpath-imports', 'deep-dist-declaration', g('package-entry-points-and-removed-types')],
    ['subpath-imports', 'namespace-import', g('package-entry-points-and-removed-types')],
    ['subpath-imports', 'not-exported-in-5', g('package-entry-points-and-removed-types')],
    ['subpath-imports', 'removed-type', g('package-entry-points-and-removed-types')],
    ['subpath-imports', 'ts-paths-alias', g('package-entry-points-and-removed-types')],
    ['subpath-imports', 'dynamic-import-of-root', g('shared-helpers-lazy-imports-and-mocks')],
    ['subpath-imports', 'full-vitest-root-mock', g('shared-helpers-lazy-imports-and-mocks')],
    ['subpath-imports', 'opaque-vitest-mock-factory', g('shared-helpers-lazy-imports-and-mocks')],
    ['subpath-imports', 'jest-root-mock', g('shared-helpers-lazy-imports-and-mocks')],
    ['controlled-props', 'spread-props', g('5-migrate-controlled-props-and-selectors')],
    ['controlled-props', 'manual-by-rule', g('timepicker-avatarcheckbox-togglebutton-tabs-starrating-datetimepicker-richtexteditor-togglerwithtext-treeview-and-menu')],
    ['controlled-props', 'native-event', g('change-details-autocomplete-slider-radiobuttongroup-and-missing-values')],
    ['controlled-props', 'uses-old-argument-3-with-no-5.0-equivalent', g('change-details-autocomplete-slider-radiobuttongroup-and-missing-values')],
    ['controlled-props', 'slider-commit-payload', g('change-details-autocomplete-slider-radiobuttongroup-and-missing-values')],
    ['controlled-props', 'mock-props-escape', g('shared-helpers-lazy-imports-and-mocks')],
    ['controlled-props', 'field-names-take-over', g('forms-pending-searches-and-the-host-environment')],
    ['controlled-props', 'search-cancel-not-wired', g('forms-pending-searches-and-the-host-environment')],
    ['mui-class-selectors', 'unmapped-class', g('stylesheets-selectors-and-removed-tokens')],
    ['mui-class-selectors', 'removed-token', g('stylesheets-selectors-and-removed-tokens')],
    ['t', 'output-does-not-parse', undefined],
  ])('%s %s → %s', (codemod, reason, anchor) => {
    expect(guideAnchor(codemod, reason)).toBe(anchor);
  });

  it('prints only ids of the closed section list', () => {
    const ids = new Set(Object.values(GUIDE_SECTIONS));
    const reasons = [...Object.keys(REASON_SECTIONS), 'mock-x', 'jest-x', 'uses-old-argument-2-x', 'other'];
    for (const codemod of ['subpath-imports', 'controlled-props', 'mui-class-selectors'])
      for (const reason of reasons) {
        const [file, id] = String(guideAnchor(codemod, reason)).split('#');
        expect(file).toBe('migration-guide-4-to-5.md');
        expect(ids.has(id), `${codemod} ${reason} → ${id}`).toBe(true);
      }
  });

  it('formatReport appends the anchor to each listed site', () => {
    const report = createReport('subpath-imports');
    report.skip('/r/a.ts', 3, 'deep-dist-import', 'vanguard/dist/index-Button.js');
    report.flag('/r/b.ts', 7, 'name-without-subpath', 'x');
    const out = formatReport(report, '/r');
    expect(out).toContain(
      '    a.ts:3 deep-dist-import (vanguard/dist/index-Button.js) → migration-guide-4-to-5.md#package-entry-points-and-removed-types',
    );
    expect(out).toContain('    b.ts:7 name-without-subpath (x) → migration-guide-4-to-5.md#4-use-public-import-paths');
  });
});
